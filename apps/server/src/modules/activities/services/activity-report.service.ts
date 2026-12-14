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

    // Strict timing & status check: Must be past activity date and COMPLETED
    const now = new Date();
    const isPastActivity = now >= activity.endDate;
    const isCompleted =
      this.activityHelper.effectiveStatus(activity) ===
      ActivityStatus.COMPLETED;

    if (!isCompleted || !isPastActivity) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_NOT_COMPLETED);
    }

    if (
      activity.status === ActivityStatus.CANCELLED ||
      activity.status === ActivityStatus.SCHEDULED
    ) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    const validFiles = (files || []).filter((f) => f?.buffer);
    if (validFiles.length === 0) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_REPORTS_REQUIRED);
    }

    if (!this.driveFileService.isConfigured()) {
      throw new BadRequestAppException(ErrorCode.DRIVE_NOT_CONFIGURED);
    }

    if (!activity.reports) {
      activity.reports = [];
    }

    // Preserve existing single report if not yet in reports array
    if (
      activity.report?.fileId &&
      !activity.reports.some((r) => r.fileId === activity.report?.fileId)
    ) {
      activity.reports.push(activity.report as any);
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
          folderId: folderId?.trim() || undefined,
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
          folderId: folderId?.trim() || undefined,
          fileSize: file.size,
        };
        activity.reports.push(reportItem as any);
        activity.report = reportItem as any;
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

    const townIdStr = this.activityHelper.resolveTownIdString(activity.townId);
    this.eventEmitter.emit(AppEvent.REPORT_UPLOADED, {
      activityId,
      activityTitle: activity.title,
      townId: townIdStr,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ReportUploadedEvent);

    return operationResult(
      this.activityHelper.mapActivity(activity),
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
      const ownsFile =
        (activity.reports || []).some((report) => report.fileId === fileId) ||
        activity.report?.fileId === fileId;
      if (!ownsFile) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      filesToDelete.push(fileId);

      // Remove from reports array
      activity.reports = (activity.reports || []).filter(
        (r) => r.fileId !== fileId,
      );

      // If active single report was this file, update to last report or clear
      if (activity.report?.fileId === fileId) {
        activity.report =
          activity.reports.length > 0
            ? activity.reports[activity.reports.length - 1]
            : undefined;
      }
    } else {
      // Bulk delete all reports for this activity
      if (activity.reports?.length) {
        for (const rep of activity.reports) {
          if (rep.fileId) filesToDelete.push(rep.fileId);
        }
      } else if (activity.report?.fileId) {
        filesToDelete.push(activity.report.fileId);
      }
      activity.reports = [];
      activity.report = undefined;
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

    const townIdStr = this.activityHelper.resolveTownIdString(activity.townId);
    this.eventEmitter.emit(AppEvent.REPORT_DELETED, {
      activityId,
      activityTitle: activity.title,
      townId: townIdStr,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies ReportDeletedEvent);

    return operationResult(
      this.activityHelper.mapActivity(activity),
      fileId
        ? SuccessCode.ACTIVITY_REPORT_FILE_DELETED
        : SuccessCode.ACTIVITY_REPORTS_DELETED,
    );
  }
}
