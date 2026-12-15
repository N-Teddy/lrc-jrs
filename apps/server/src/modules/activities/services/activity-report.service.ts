import {
  ActivityStatus,
  ErrorCode,
  type IActivity,
  type IAuthUser,
  OperationResult,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { Activity, type ActivityDocument } from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { DriveFileService } from '../../media/providers/google-drive/drive-file.service';
import { validateReportUpload } from '../../media/upload-validation.util';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  ReportDeletedEvent,
  ReportUploadedEvent,
} from '../../notifications/events/report.events';
import { ActivityHelper } from '../helpers/activity.helper';
import { activityStatus } from '../helpers/activity-status.util';
import { ActivityQueryService } from './activity-query.service';
import { DriveFolderOwnershipService } from './drive-folder-ownership.service';

@Injectable()
export class ActivityReportService {
  private readonly logger = new Logger(ActivityReportService.name);
  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    private readonly driveFileService: DriveFileService,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly activityHelper: ActivityHelper,
    private readonly activityQuery: ActivityQueryService,
    private readonly folderOwnership: DriveFolderOwnershipService,
  ) {}

  /**
   * Upload one or multiple activity report files to Google Drive
   * (Strictly only available after the activity and if completed)
   */
  async uploadReports(
    activityId: string,
    files: Express.Multer.File[],
    summary: string | undefined,
    currentUser: IAuthUser,
    folderId?: string,
    uploadId?: string,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.verify.requireById(
      this.activityModel,
      activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
        filter: { isDeleted: false },
      },
    );

    if (activityStatus(activity) !== ActivityStatus.COMPLETED) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_NOT_COMPLETED);
    }

    const existingUpload = uploadId
      ? activity.reports?.some(
          (report) =>
            report.uploadId === uploadId &&
            String(report.uploadedBy) === currentUser.id,
        )
      : false;
    if (existingUpload) {
      return operationResult(
        await this.activityQuery.findById(activityId),
        SuccessCode.ACTIVITY_REPORT_UPLOADED,
      );
    }

    const validFiles = (files || []).filter((f) => f?.buffer);
    if (validFiles.length === 0) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_REPORTS_REQUIRED);
    }

    if (!this.driveFileService.isConfigured()) {
      throw new BadRequestAppException(ErrorCode.DRIVE_NOT_CONFIGURED);
    }

    const targetFolderId = folderId?.trim() || undefined;
    await this.folderOwnership.assertCanAddTo(currentUser, targetFolderId);

    if (!activity.reports) {
      activity.reports = [];
    }

    const uploadedFileIds: string[] = [];
    try {
      const sanitizedTitle = activity.title.replace(/[^a-zA-Z0-9_-]/g, '_');
      for (const file of validFiles) {
        validateReportUpload(file.buffer, file.mimetype);
        const uploadResult = await this.driveFileService.uploadFile({
          filename: `Report_${sanitizedTitle}_${Date.now()}_${file.originalname}`,
          mimeType: file.mimetype,
          content: file.buffer,
          folderId: targetFolderId,
        });
        uploadedFileIds.push(uploadResult.fileId);
        const reportItem = {
          fileId: uploadResult.fileId,
          filename: file.originalname,
          webViewLink: uploadResult.webViewLink,
          uploadedBy: new Types.ObjectId(currentUser.id),
          uploadedByName: currentUser.fullName,
          uploadedAt: new Date(),
          summary: summary?.trim(),
          folderId: targetFolderId,
          fileSize: file.size,
          uploadId: uploadId || undefined,
        };
        activity.reports.push(reportItem as any);
      }
      await activity.save();
    } catch (error) {
      await Promise.all(
        uploadedFileIds.map(async (fileId) => {
          try {
            await this.driveFileService.deleteFile(fileId);
          } catch (cleanupError) {
            this.logger.error(
              `Failed to clean up orphan report ${fileId}`,
              cleanupError,
            );
          }
        }),
      );
      throw error;
    }

    this.eventEmitter.emit(AppEvent.REPORT_UPLOADED, {
      activityId,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ReportUploadedEvent);

    return operationResult(
      await this.activityQuery.findById(activityId),
      SuccessCode.ACTIVITY_REPORT_UPLOADED,
    );
  }

  /**
   * Delete an activity report file (or all reports if fileId not specified)
   */
  async deleteReport(
    activityId: string,
    currentUser: IAuthUser,
    fileId?: string,
  ): Promise<OperationResult<IActivity>> {
    const activity = await this.verify.requireById(
      this.activityModel,
      activityId,
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        invalidIdCode: ErrorCode.ACTIVITY_INVALID_ID,
        filter: { isDeleted: false },
      },
    );

    const filesToDelete: string[] = [];
    if (fileId) {
      const ownsFile = (activity.reports || []).some(
        (report) => report.fileId === fileId,
      );
      if (!ownsFile) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      filesToDelete.push(fileId);

      // Remove from reports array
      activity.reports = (activity.reports || []).filter(
        (r) => r.fileId !== fileId,
      );
    } else {
      // Bulk delete all reports for this activity
      for (const rep of activity.reports ?? []) {
        if (rep.fileId) filesToDelete.push(rep.fileId);
      }
      activity.reports = [];
    }

    await activity.save();

    await Promise.all(
      filesToDelete.map(async (driveFileId) => {
        try {
          await this.driveFileService.deleteFile(driveFileId);
        } catch (error) {
          this.logger.error(
            `Report ${driveFileId} was removed from activity metadata but could not be deleted from Drive`,
            error,
          );
        }
      }),
    );

    this.eventEmitter.emit(AppEvent.REPORT_DELETED, {
      activityId,
      activityTitle: activity.title,
      ...this.activityHelper.eventTowns(activity),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ReportDeletedEvent);

    return operationResult(
      await this.activityQuery.findById(activityId),
      fileId
        ? SuccessCode.ACTIVITY_REPORT_FILE_DELETED
        : SuccessCode.ACTIVITY_REPORTS_DELETED,
    );
  }
}
