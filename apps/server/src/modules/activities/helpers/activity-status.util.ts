import { ActivityStatus } from '@jrs/shared';
import type { QueryFilter } from 'mongoose';
import type { ActivityDocument } from '../../../database/schemas';

interface ActivitySchedule {
  isCancelled: boolean;
  startDate: Date;
  endDate: Date;
}

/** Cancelling is a decision; every other status follows from the dates. */
export function activityStatus(
  activity: ActivitySchedule,
  now = new Date(),
): ActivityStatus {
  if (activity.isCancelled) return ActivityStatus.CANCELLED;
  if (now < activity.startDate) return ActivityStatus.SCHEDULED;
  return now <= activity.endDate
    ? ActivityStatus.IN_PROGRESS
    : ActivityStatus.COMPLETED;
}

/** Mongo filter for the activities `activityStatus` gives this status to. */
export function activityStatusFilter(
  status: ActivityStatus,
  now = new Date(),
): QueryFilter<ActivityDocument> {
  switch (status) {
    case ActivityStatus.CANCELLED:
      return { isCancelled: true };
    case ActivityStatus.SCHEDULED:
      return { isCancelled: false, startDate: { $gt: now } };
    case ActivityStatus.IN_PROGRESS:
      return {
        isCancelled: false,
        startDate: { $lte: now },
        endDate: { $gte: now },
      };
    case ActivityStatus.COMPLETED:
      return { isCancelled: false, endDate: { $lt: now } };
  }
}
