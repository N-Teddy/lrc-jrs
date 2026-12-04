import {
  ACTIVITY_RULES,
  ActivityStatus,
  ActivityType,
  AttendanceStatus,
  AttendeeType,
  DateUtil,
  ErrorCode,
  type IActivity,
  type IActivityChangeLog,
  type IActivityReport,
  type IActivityStats,
  type IAttendance,
  type IAttendanceItem,
  type IAuthUser,
  type IMemberAttendanceHistoryItem,
  type IMemberAttendanceHistoryResponse,
  type IPaginatedActivitiesResponse,
  type MemberEngagementLevel,
  type OperationResult,
  operationResult,
  PaginationUtil,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import {
  Activity,
  type ActivityDocument,
  Attendance,
  type AttendanceDocument,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { DriveFileService } from '../../../services/drive/drive-file.service';
import { VerificationService } from '../../../shared/verification.service';
import type {
  ActivityCancelledEvent,
  ActivityCompletedEvent,
  ActivityCreatedEvent,
  ActivityDeletedEvent,
  ActivityReopenedEvent,
  ActivityUpdatedEvent,
} from '../../notifications/events/activity.events';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  AttendanceLockedEvent,
  AttendanceRecordedEvent,
  AttendanceUnlockedEvent,
} from '../../notifications/events/attendance.events';
import type {
  DriveFileDeletedEvent,
  DriveFileUploadedEvent,
  ReportDeletedEvent,
  ReportUploadedEvent,
} from '../../notifications/events/report.events';
import type {
  ActivityQueryDto,
  CreateActivityDto,
  RecordAttendanceDto,
  UpdateActivityDto,
} from '../dto';

@Injectable()
export class ActivityReportService {
  private readonly logger = new Logger(ActivityReportService.name);

  constructor(
    @InjectModel(Activity.name)
    private readonly activityModel: Model<ActivityDocument>,
    @InjectModel(Attendance.name)
    private readonly attendanceModel: Model<AttendanceDocument>,
    @InjectModel(Town.name)
    private readonly townModel: Model<TownDocument>,
    @InjectModel(User.name) readonly _userModel: Model<UserDocument>,
    private readonly driveFileService: DriveFileService,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
  ) {
    void InjectModel;
    void Activity;
    void Attendance;
    void User;
  }

  /**
   * Auto-determine activity status based on date/time schedule
   */
  public determineStatus(startDate: Date, endDate: Date): ActivityStatus {
    const now = new Date();
    if (now < startDate) {
      return ActivityStatus.SCHEDULED;
    }
    if (now >= startDate && now <= endDate) {
      return ActivityStatus.IN_PROGRESS;
    }
    return ActivityStatus.COMPLETED;
  }

  /**
   * Helper to validate activityId and fetch active activity or throw appropriate error
   */
  private async findValidActivityById(
    activityId: string,
  ): Promise<ActivityDocument> {
    if (!Types.ObjectId.isValid(activityId)) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_ID);
    }

    return this.verify.require(
      this.activityModel,
      { _id: activityId, isDeleted: false },
      {
        notFoundCode: ErrorCode.ACTIVITY_NOT_FOUND,
        params: { id: activityId },
      },
    );
  }

  /**
   * Maps an Activity document to IActivity interface
   */
  private mapActivity(
    doc: ActivityDocument,
    attendanceCounts?: { members: number; guests: number; total: number },
  ): IActivity {
    const rawTown = doc.townId as unknown;
    const hasTownPopulated =
      rawTown &&
      typeof rawTown === 'object' &&
      'name' in (rawTown as Record<string, unknown>);

    const townObj = hasTownPopulated
      ? (rawTown as { _id: Types.ObjectId; name: string; code: string })
      : undefined;

    const rawHostTown = doc.hostTownId as unknown;
    const hasHostTownPopulated =
      rawHostTown &&
      typeof rawHostTown === 'object' &&
      'name' in (rawHostTown as Record<string, unknown>);

    const hostTownObj = hasHostTownPopulated
      ? (rawHostTown as { _id: Types.ObjectId; name: string; code: string })
      : undefined;

    const rawIncludedTowns = ((doc as any).includedTownIds || []) as unknown[];
    const includedTownIds: string[] = [];
    const includedTowns: any[] = [];

    for (const item of rawIncludedTowns) {
      if (
        item &&
        typeof item === 'object' &&
        'name' in (item as Record<string, unknown>)
      ) {
        const t = item as { _id: Types.ObjectId; name: string; code: string };
        includedTownIds.push(t._id.toString());
        includedTowns.push({
          id: t._id.toString(),
          name: t.name,
          code: t.code,
          activePcCount: 0,
        });
      } else if (item) {
        includedTownIds.push(item.toString());
      }
    }

    const changeHistory: IActivityChangeLog[] = (doc.changeHistory || []).map(
      (log, index) => ({
        id: `log-${index}`,
        changeType: log.changeType as
          | 'RESCHEDULED'
          | 'LOCATION_CHANGED'
          | 'STATUS_CHANGED',
        changedBy: log.changedBy?.toString() || '',
        changedByName: log.changedByName || 'System',
        changedAt: log.changedAt
          ? log.changedAt.toISOString()
          : new Date().toISOString(),
        previousValues: log.previousValues || {},
        newValues: log.newValues || {},
        reason: log.reason,
      }),
    );

    const rawReports = (doc as any).reports || [];
    let reports: IActivityReport[] = rawReports.map((r: any) => ({
      fileId: r.fileId,
      filename: r.filename,
      webViewLink: r.webViewLink,
      uploadedBy: r.uploadedBy?.toString() || '',
      uploadedByName: r.uploadedByName,
      uploadedAt: r.uploadedAt
        ? r.uploadedAt instanceof Date
          ? r.uploadedAt.toISOString()
          : new Date(r.uploadedAt).toISOString()
        : new Date().toISOString(),
      summary: r.summary,
      folderId: r.folderId,
      fileSize: r.fileSize,
    }));

    if (reports.length === 0 && doc.report?.fileId) {
      reports = [
        {
          fileId: doc.report.fileId,
          filename: doc.report.filename,
          webViewLink: doc.report.webViewLink,
          uploadedBy: doc.report.uploadedBy?.toString() || '',
          uploadedByName: doc.report.uploadedByName,
          uploadedAt: doc.report.uploadedAt
            ? doc.report.uploadedAt.toISOString()
            : new Date().toISOString(),
          summary: doc.report.summary,
          folderId: (doc.report as any).folderId,
          fileSize: (doc.report as any).fileSize,
        },
      ];
    }

    const latestReport =
      reports.length > 0 ? reports[reports.length - 1] : undefined;

    return {
      id: doc._id.toString(),
      title: doc.title,
      activityType: doc.activityType,
      startDate: doc.startDate.toISOString(),
      endDate: doc.endDate.toISOString(),
      townId: townObj ? townObj._id.toString() : doc.townId?.toString() || '',
      town: townObj
        ? {
            id: townObj._id.toString(),
            name: townObj.name,
            code: townObj.code,
            activePcCount: 0,
          }
        : undefined,
      locationVenue: doc.locationVenue,
      notes: doc.notes,
      hostTownId: hostTownObj
        ? hostTownObj._id.toString()
        : doc.hostTownId?.toString() || '',
      hostTown: hostTownObj
        ? {
            id: hostTownObj._id.toString(),
            name: hostTownObj.name,
            code: hostTownObj.code,
            activePcCount: 0,
          }
        : undefined,
      includedTownIds,
      includedTowns: includedTowns.length > 0 ? includedTowns : undefined,
      status:
        doc.status === ActivityStatus.CANCELLED
          ? ActivityStatus.CANCELLED
          : this.determineStatus(doc.startDate, doc.endDate),
      changeHistory,
      attendanceCount: attendanceCounts || { members: 0, guests: 0, total: 0 },
      isAttendanceLocked: Boolean(doc.isAttendanceLocked),
      attendanceLockedAt: doc.attendanceLockedAt?.toISOString(),
      attendanceLockedBy: doc.attendanceLockedBy?.toString(),
      attendanceLockedByName: doc.attendanceLockedByName,
      report: latestReport,
      reports,
      remindersSent: doc.remindersSent || [],
      createdBy: doc.createdBy?.toString() || '',
      createdAt: (doc as any).createdAt
        ? (doc as any).createdAt.toISOString()
        : new Date().toISOString(),
      updatedAt: (doc as any).updatedAt
        ? (doc as any).updatedAt.toISOString()
        : new Date().toISOString(),
    };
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
    const activity = await this.findValidActivityById(activityId);

    // Strict timing & status check: Must be past activity date and COMPLETED
    const now = new Date();
    const isPastActivity = now >= activity.endDate;
    const effectiveStatus =
      activity.status === ActivityStatus.CANCELLED
        ? ActivityStatus.CANCELLED
        : this.determineStatus(activity.startDate, activity.endDate);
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
      this.mapActivity(activity),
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
    const activity = await this.findValidActivityById(activityId);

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
      this.mapActivity(activity),
      fileId
        ? SuccessCode.ACTIVITY_REPORT_FILE_DELETED
        : SuccessCode.ACTIVITY_REPORTS_DELETED,
    );
  }

  /**
   * Upload standalone files directly to Google Drive without an activity
   */
}
