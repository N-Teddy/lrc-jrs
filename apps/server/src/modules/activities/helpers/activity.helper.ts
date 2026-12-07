import {
  ACTIVITY_RULES,
  ActivityStatus,
  AttendanceStatus,
  AttendeeType,
  DateUtil,
  ErrorCode,
  IActivity,
  IActivityChangeLog,
  IActivityReport,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions';
import { ActivityDocument } from '../../../database/schemas';

@Injectable()
export class ActivityHelper {
  /**
   * Auto-determine activity status based on date/time schedule
   */
  determineStatus(startDate: Date, endDate: Date): ActivityStatus {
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
   * Effective status: CANCELLED wins, otherwise derive from dates
   */
  effectiveStatus(activity: {
    status: ActivityStatus;
    startDate: Date;
    endDate: Date;
  }): ActivityStatus {
    return activity.status === ActivityStatus.CANCELLED
      ? ActivityStatus.CANCELLED
      : this.determineStatus(activity.startDate, activity.endDate);
  }

  /**
   * Extract an ID string from a possibly-populated town reference
   */
  resolveTownIdString(townRef: unknown): string {
    if (!townRef) return '';
    const ref = townRef as {
      _id?: { toString(): string };
      toString(): string;
    };
    return ref._id?.toString() || ref.toString() || '';
  }

  /**
   * Count PRESENT attendees split by member/guest
   */
  countPresentByType(
    attendees:
      | ReadonlyArray<{ status?: string; attendeeType?: string }>
      | null
      | undefined,
  ): { members: number; guests: number; total: number } {
    let members = 0;
    let guests = 0;
    for (const item of attendees || []) {
      if (item.status !== AttendanceStatus.PRESENT) continue;
      if (item.attendeeType === AttendeeType.MEMBER) members++;
      else if (item.attendeeType === AttendeeType.GUEST) guests++;
    }
    return { members, guests, total: members + guests };
  }

  /**
   * Validate that activity startDate complies with date boundaries:
   * - Cannot be for a month that has passed.
   * - If it is a new month, it cannot be for more than two weeks back into the previous month.
   */
  validateActivityDate(startDate: Date): void {
    const now = new Date();
    if (startDate.getUTCFullYear() < 2026) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_MIN_YEAR, {
        minYear: 2026,
      });
    }

    const currentMonthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0,
    );

    if (startDate < currentMonthStart) {
      const twoWeeksAgo = DateUtil.subtractDays(
        now,
        ACTIVITY_RULES.ATTENDANCE_LOOKBACK_DAYS,
      );
      const monthsDiff =
        (now.getFullYear() - startDate.getFullYear()) * 12 +
        (now.getMonth() - startDate.getMonth());

      if (monthsDiff !== 1 || startDate < twoWeeksAgo) {
        throw new BadRequestAppException(ErrorCode.ACTIVITY_INVALID_DATE, {
          message:
            'Activities cannot be scheduled for past months, except within the 14-day grace window into the previous month.',
        });
      }
    }
  }

  /**
   * Maps an Activity document to IActivity interface
   */
  mapActivity(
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
      createdAt: doc.createdAt
        ? doc.createdAt.toISOString()
        : new Date().toISOString(),
      updatedAt: doc.updatedAt
        ? doc.updatedAt.toISOString()
        : new Date().toISOString(),
    };
  }
}
