import {
  ErrorCode,
  type IAuthUser,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { assertTownAccess } from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { Activity, type ActivityDocument } from '../../../database/schemas';
import { DriveFileService } from '../../media/providers/google-drive/drive-file.service';
import { DriveFolderService } from '../../media/providers/google-drive/drive-folder.service';
import type { IDriveFileItem } from '../../media/providers/google-drive/google-drive.types';
import { validateReportUpload } from '../../media/upload-validation.util';
import { AppEvent } from '../../notifications/events/app.events';
import type { ReportDeletedEvent } from '../../notifications/events/report.events';

@Injectable()
export class DriveAdministrationService {
  private readonly logger = new Logger(DriveAdministrationService.name);

  constructor(
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    private readonly driveFiles: DriveFileService,
    private readonly driveFolders: DriveFolderService,
    private readonly events: EventEmitter2,
  ) {}

  async getFolders() {
    if (!this.driveFolders.isConfigured()) return [];
    try {
      return await this.driveFolders.listFolders();
    } catch (error) {
      this.logger.warn(
        `Drive folder listing unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  async getFileStream(fileId: string, user: IAuthUser) {
    if (!this.driveFiles.isConfigured()) return null;
    const activity = await this.activities
      .findOne({
        isDeleted: false,
        $or: [{ 'reports.fileId': fileId }, { 'report.fileId': fileId }],
      })
      .select('hostTownId townId')
      .exec();
    if (activity) {
      assertTownAccess(
        user,
        (activity.hostTownId ?? activity.townId)?.toString(),
        'read',
      );
    } else {
      throw new NotFoundAppException(ErrorCode.NOT_FOUND);
    }
    return this.driveFiles.getFileStream(fileId);
  }

  async getFiles(folderId?: string) {
    let driveFiles: Awaited<ReturnType<DriveFileService['listFiles']>> = [];
    if (this.driveFiles.isConfigured()) {
      try {
        driveFiles = await this.driveFiles.listFiles(folderId);
      } catch (error) {
        this.logger.warn(
          `Drive file listing unavailable: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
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
    const reportByFileId = new Map<string, Record<string, unknown>>();

    for (const activity of activities as any[]) {
      const reports = activity.reports?.length
        ? activity.reports
        : activity.report
          ? [activity.report]
          : [];
      for (const report of reports) {
        if (!report.fileId) continue;
        reportByFileId.set(report.fileId, report);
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

    const result: Array<IDriveFileItem & Record<string, unknown>> =
      driveFiles.map((file) => ({
        ...file,
        ...metadata.get(file.fileId),
      }));
    const driveFileIds = new Set(driveFiles.map((file) => file.fileId));
    for (const [fileId, details] of metadata) {
      if (driveFileIds.has(fileId)) continue;
      const report = reportByFileId.get(fileId);
      if (report && typeof report.filename === 'string') {
        result.push({
          ...report,
          ...details,
          fileId,
          filename: report.filename,
        } as IDriveFileItem & Record<string, unknown>);
      }
    }
    return result;
  }

  private assertDriveConfigured(): void {
    if (!this.driveFiles.isConfigured() || !this.driveFolders.isConfigured()) {
      throw new BadRequestAppException(ErrorCode.DRIVE_NOT_CONFIGURED);
    }
  }

  async uploadFiles(
    files: Express.Multer.File[],
    folderId: string | undefined,
    summary: string | undefined,
    user: IAuthUser,
  ) {
    this.assertDriveConfigured();
    if (!files?.length) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FILES_REQUIRED);
    }
    for (const file of files) validateReportUpload(file.buffer, file.mimetype);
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
    return operationResult(uploaded, SuccessCode.DRIVE_FILE_UPLOADED);
  }

  async deleteFile(fileId: string, user: IAuthUser) {
    this.assertDriveConfigured();
    const activity = await this.activities
      .findOne({
        isDeleted: false,
        $or: [{ 'reports.fileId': fileId }, { 'report.fileId': fileId }],
      })
      .select('reports report hostTownId townId title');
    if (!activity) throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    assertTownAccess(
      user,
      (activity.hostTownId ?? activity.townId)?.toString(),
      'write',
    );
    activity.reports = (activity.reports ?? []).filter(
      (report) => report.fileId !== fileId,
    );
    if (activity.report?.fileId === fileId)
      activity.report = activity.reports.at(-1);
    await activity.save();
    await this.driveFiles.deleteFile(fileId);
    this.events.emit(AppEvent.REPORT_DELETED, {
      activityId: activity._id.toString(),
      activityTitle: activity.title,
      townId: activity.townId.toString(),
      actorId: user.id,
      actorName: user.fullName,
    } satisfies ReportDeletedEvent);
    return operationResult(
      { success: true, fileId },
      SuccessCode.DRIVE_FILE_DELETED,
    );
  }

  async createFolder(name: string, parentId?: string) {
    this.assertDriveConfigured();
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    return operationResult(
      await this.driveFolders.createFolder(name.trim(), parentId),
      SuccessCode.DRIVE_FOLDER_CREATED,
    );
  }

  async renameFolder(folderId: string, name: string) {
    this.assertDriveConfigured();
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    return operationResult(
      await this.driveFolders.renameFolder(folderId, name.trim()),
      SuccessCode.DRIVE_FOLDER_RENAMED,
    );
  }

  async deleteFolder(folderId: string) {
    this.assertDriveConfigured();
    if (folderId === 'root') {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const result = await this.driveFolders.deleteFolder(folderId);
    return operationResult(result, SuccessCode.DRIVE_FOLDER_DELETED);
  }
}
