import {
  ErrorCode,
  type IAuthUser,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { Activity, type ActivityDocument } from '../../../database/schemas';
import { DriveFileService } from '../../media/providers/google-drive/drive-file.service';
import { DriveFolderService } from '../../media/providers/google-drive/drive-folder.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  DriveFileDeletedEvent,
  DriveFileUploadedEvent,
  ReportDeletedEvent,
} from '../../notifications/events/report.events';

@Injectable()
export class DriveAdministrationService {
  constructor(
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    private readonly driveFiles: DriveFileService,
    private readonly driveFolders: DriveFolderService,
    private readonly events: EventEmitter2,
  ) {}

  getFolders() {
    return this.driveFolders.listFolders();
  }

  getFileStream(fileId: string) {
    return this.driveFiles.getFileStream(fileId);
  }

  async getFiles(folderId?: string) {
    const driveFiles = await this.driveFiles.listFiles(folderId);
    const activities = await this.activities
      .find({
        isDeleted: false,
        $or: [
          { 'reports.0': { $exists: true } },
          { 'report.fileId': { $exists: true } },
        ],
      })
      .select('title startDate townId reports report')
      .lean()
      .exec();
    const metadata = new Map<string, Record<string, unknown>>();

    for (const activity of activities as any[]) {
      const reports = activity.reports?.length
        ? activity.reports
        : activity.report
          ? [activity.report]
          : [];
      for (const report of reports) {
        if (!report.fileId) continue;
        metadata.set(report.fileId, {
          activityId: activity._id.toString(),
          activityTitle: activity.title,
          activityDate:
            activity.startDate?.toISOString?.() || activity.startDate,
          uploadedByName: report.uploadedByName,
          summary: report.summary,
        });
      }
    }

    const result = driveFiles.map((file) => ({
      ...file,
      ...metadata.get(file.fileId),
    }));
    for (const [fileId, details] of metadata) {
      if (result.some((file) => file.fileId === fileId)) continue;
      const activity = (activities as any[]).find((item) =>
        [...(item.reports ?? []), ...(item.report ? [item.report] : [])].some(
          (report) => report.fileId === fileId,
        ),
      );
      const report = [
        ...(activity?.reports ?? []),
        ...(activity?.report ? [activity.report] : []),
      ].find((item) => item.fileId === fileId);
      if (report) result.push({ ...report, ...details });
    }
    return result;
  }

  async uploadFiles(
    files: Express.Multer.File[],
    folderId: string | undefined,
    summary: string | undefined,
    user: IAuthUser,
  ) {
    if (!files?.length) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FILES_REQUIRED);
    }
    const uploaded = [];
    for (const file of files) {
      const result = await this.driveFiles.uploadFile({
        filename: file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_'),
        mimeType: file.mimetype,
        content: file.buffer,
        folderId: folderId?.trim() || undefined,
      });
      uploaded.push({
        ...result,
        filename: file.originalname,
        uploadedByName: user.fullName,
        uploadedAt: new Date().toISOString(),
        folderId: folderId?.trim() || undefined,
        fileSize: file.size,
        summary: summary?.trim(),
      });
    }
    if (uploaded[0] && user.homeTownId) {
      this.events.emit(AppEvent.DRIVE_FILE_UPLOADED, {
        activityId: uploaded[0].fileId,
        activityTitle: 'Vault',
        townId: user.homeTownId,
        fileName: uploaded[0].filename,
        actorId: user.id,
        actorName: user.fullName,
      } satisfies DriveFileUploadedEvent);
    }
    return operationResult(uploaded, SuccessCode.DRIVE_FILE_UPLOADED);
  }

  async deleteFile(fileId: string, user: IAuthUser) {
    const activity = await this.activities.findOne({
      isDeleted: false,
      $or: [{ 'reports.fileId': fileId }, { 'report.fileId': fileId }],
    });
    if (activity) {
      activity.reports = (activity.reports ?? []).filter(
        (report) => report.fileId !== fileId,
      );
      if (activity.report?.fileId === fileId)
        activity.report = activity.reports.at(-1);
      await activity.save();
    }
    await this.driveFiles.deleteFile(fileId);
    const townId = activity?.townId?.toString() || user.homeTownId;
    if (townId) {
      this.events.emit(
        activity ? AppEvent.REPORT_DELETED : AppEvent.DRIVE_FILE_DELETED,
        activity
          ? ({
              activityId: activity._id.toString(),
              activityTitle: activity.title,
              townId,
              actorId: user.id,
              actorName: user.fullName,
            } satisfies ReportDeletedEvent)
          : ({
              activityId: fileId,
              activityTitle: 'Vault',
              townId,
              fileName: fileId,
              actorId: user.id,
              actorName: user.fullName,
            } satisfies DriveFileDeletedEvent),
      );
    }
    return operationResult(
      { success: true, fileId },
      SuccessCode.DRIVE_FILE_DELETED,
    );
  }

  async createFolder(name: string, parentId?: string) {
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    return operationResult(
      await this.driveFolders.createFolder(name.trim(), parentId),
      SuccessCode.DRIVE_FOLDER_CREATED,
    );
  }

  async renameFolder(folderId: string, name: string) {
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    return operationResult(
      await this.driveFolders.renameFolder(folderId, name.trim()),
      SuccessCode.DRIVE_FOLDER_RENAMED,
    );
  }

  async deleteFolder(folderId: string, user?: IAuthUser) {
    const result = await this.driveFolders.deleteFolder(folderId);
    const townId = user?.homeTownId?.toString();
    if (user && townId) {
      this.events.emit(AppEvent.DRIVE_FILE_DELETED, {
        activityId: folderId,
        activityTitle: 'Vault',
        townId,
        fileName: folderId,
        actorId: user.id,
        actorName: user.fullName,
      } satisfies DriveFileDeletedEvent);
    }
    return operationResult(result, SuccessCode.DRIVE_FOLDER_DELETED);
  }
}
