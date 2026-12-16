import {
  ACTIVITY_RULES,
  DateUtil,
  ErrorCode,
  IActivity,
  IActivityChangeLog,
  IActivityReport,
  type IAuthUser,
  type ITown,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { BadRequestAppException } from '../../../core/exceptions';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import { ActivityDocument } from '../../../database/schemas';
import type { ActivityEvent } from '../../notifications/events/activity.events';
import { activityStatus } from './activity-status.util';
import type { AttendanceCounts } from './attendance-count.util';

@Injectable()
export class ActivityHelper {
  /**
   * Towns that hear about an activity: the host first, then the venue and the
   * included towns. The host also decides who may manage the activity.
   */
  eventTowns(activity: {
    hostTownId?: unknown;
    townId: unknown;
    includedTownIds?: readonly unknown[];
  }): { hostTownId: string; townIds: string[] } {
    const hostTownId = refId(activity.hostTownId ?? activity.townId);
    const townIds = [
      hostTownId,
      refId(activity.townId),
      ...(activity.includedTownIds ?? []).map(refId),
    ].filter(Boolean);
    return { hostTownId, townIds: [...new Set(townIds)] };
  }

  /** The part shared by every event about an activity. */
  event(activity: ActivityDocument, actor: IAuthUser): ActivityEvent {
    return {
      activityId: activity._id.toString(),
      activityTitle: activity.title,
      ...this.eventTowns(activity),
      actorId: actor.id,
      actorName: actor.fullName,
    };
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
    attendanceCounts?: AttendanceCounts,
  ): IActivity {
    const includedTownRefs: readonly unknown[] = (
      doc.includedTownIds ?? []
    ).filter(Boolean);
    const includedTowns = includedTownRefs
      .map(toTownSummary)
      .filter((town): town is ITown => Boolean(town));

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

    const reports: IActivityReport[] = (doc.reports ?? []).map((r) => ({
      fileId: r.fileId,
      filename: r.filename,
      webViewLink: r.webViewLink,
      uploadedBy: r.uploadedBy?.toString() || '',
      uploadedByName: r.uploadedByName,
      uploadedAt: new Date(r.uploadedAt ?? Date.now()).toISOString(),
      summary: r.summary,
      folderId: r.folderId,
      fileSize: r.fileSize,
    }));

    const latestReport =
      reports.length > 0 ? reports[reports.length - 1] : undefined;

    return {
      id: doc._id.toString(),
      title: doc.title,
      activityType: doc.activityType,
      startDate: doc.startDate.toISOString(),
      endDate: doc.endDate.toISOString(),
      townId: refId(doc.townId),
      town: toTownSummary(doc.townId),
      locationVenue: doc.locationVenue,
      notes: doc.notes,
      hostTownId: refId(doc.hostTownId),
      hostTown: toTownSummary(doc.hostTownId),
      includedTownIds: includedTownRefs.map(refId),
      includedTowns: includedTowns.length > 0 ? includedTowns : undefined,
      status: activityStatus(doc),
      changeHistory,
      attendanceCount: attendanceCounts || { members: 0, guests: 0, total: 0 },
      isAttendanceLocked: Boolean(doc.isAttendanceLocked),
      attendanceLockedAt: doc.attendanceLockedAt?.toISOString(),
      attendanceLockedBy: doc.attendanceLockedBy?.toString(),
      attendanceLockedByName: doc.attendanceLockedByName,
      report: latestReport,
      reports,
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
