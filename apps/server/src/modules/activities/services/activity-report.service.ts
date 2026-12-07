import {
  ActivityStatus,
  ErrorCode,
  type IActivity,
  type IActivityChangeLog,
  type IActivityReport,
  type IAuthUser,
  OperationResult,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import {
  Activity,
  ActivityDocument,
  Attendance,
  type AttendanceDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { DriveFileService } from '../../media/providers/google-drive/drive-file.service';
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
    @InjectModel(Attendance.name)
    @InjectModel(Town.name)
    @InjectModel(User.name)
    readonly _userModel: Model<UserDocument>,
    private readonly driveFileService: DriveFileService,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly activityHelper: ActivityHelper,
  ) {
    void InjectModel;
    void Activity;
    void Attendance;
    void User;
  }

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
    const activity = await this.verify.require(
      this.activityModel,
      { _id: activityId, isDeleted: false },
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        params: { id: activityId },
      },
    );

    // Strict timing & status check: Must be past activity date and COMPLETED
    const now = new Date();
    const isPastActivity = now >= activity.endDate;
    const effectiveStatus =
      activity.status === ActivityStatus.CANCELLED
        ? ActivityStatus.CANCELLED
        : this.activityHelper.determineStatus(
            activity.startDate,
            activity.endDate,
          );
    const isCompleted = effectiveStatus === ActivityStatus.COMPLETED;

    if (!isCompleted || !isPastActivity) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_ALREADY_COMPLETED);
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

    for (const file of validFiles) {
      const sanitizedTitle = activity.title.replace(/[^a-zA-Z0-9_-]/g, '_');
      const uploadResult = await this.driveFileService.uploadFile({
        filename: `Report_${sanitizedTitle}_${Date.now()}_${file.originalname}`,
        mimeType: file.mimetype,
        content: file.buffer,
        folderId: folderId?.trim() || undefined,
      });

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

    const reportTownIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    this.eventEmitter.emit(AppEvent.REPORT_UPLOADED, {
      activityId,
      activityTitle: activity.title,
      townId: reportTownIdStr,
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
    const activity = await this.verify.require(
      this.activityModel,
      { _id: activityId, isDeleted: false },
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        params: { id: activityId },
      },
    );

    if (fileId) {
      // Delete specific file from Google Drive
      await this.driveFileService.deleteFile(fileId);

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
          if (rep.fileId) await this.driveFileService.deleteFile(rep.fileId);
        }
      } else if (activity.report?.fileId) {
        await this.driveFileService.deleteFile(activity.report.fileId);
      }
      activity.reports = [];
      activity.report = undefined;
    }

    await activity.save();

    const reportTownIdStr =
      activity.townId?._id?.toString() || activity.townId?.toString() || '';
    this.eventEmitter.emit(AppEvent.REPORT_DELETED, {
      activityId,
      activityTitle: activity.title,
      townId: reportTownIdStr,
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

  /**
   * Upload standalone files directly to Google Drive without an activity
   */
}
