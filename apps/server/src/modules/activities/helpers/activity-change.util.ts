import { ActivityStatus, SuccessCode } from '@jrs/shared';
import { refId } from '../../../core/utils/ref-id.util';
import type {
  ActivityChangeValues,
  ActivityDocument,
} from '../../../database/schemas';
import { AppEvent } from '../../notifications/events/app.events';
import { activityStatus } from './activity-status.util';

export type ActivityChangeCategory =
  | 'date'
  | 'location'
  | 'status'
  | 'type'
  | 'participants'
  | 'details';

/** The kind of change each field stands for in the history. */
const CATEGORY_OF = {
  startDate: 'date',
  endDate: 'date',
  townId: 'location',
  status: 'status',
  title: 'details',
  activityType: 'type',
  notes: 'details',
  includedTownIds: 'participants',
} as const satisfies Record<string, ActivityChangeCategory>;

type TrackedField = keyof typeof CATEGORY_OF;
type ActivitySnapshot = Required<Pick<ActivityChangeValues, TrackedField>>;

/** The label when an update is about one thing only. */
const LABEL_OF: Record<Exclude<ActivityChangeCategory, 'status'>, string> = {
  date: 'RESCHEDULED',
  location: 'LOCATION_CHANGED',
  type: 'TYPE_CHANGED',
  participants: 'PARTICIPANTS_CHANGED',
  details: 'DETAILS_CHANGED',
};

/** The fields an update may change, as plain text that can be compared. */
export function snapshotActivity(activity: ActivityDocument): ActivitySnapshot {
  return {
    startDate: activity.startDate.toISOString(),
    endDate: activity.endDate.toISOString(),
    townId: refId(activity.townId),
    status: activityStatus(activity),
    title: activity.title,
    activityType: activity.activityType,
    notes: activity.notes?.trim() ?? '',
    includedTownIds: (activity.includedTownIds ?? []).map(refId).sort(),
  };
}

export interface ActivityChanges {
  categories: ReadonlySet<ActivityChangeCategory>;
  previousValues: Partial<ActivitySnapshot>;
  newValues: Partial<ActivitySnapshot>;
}

export function compareActivity(
  before: ActivitySnapshot,
  after: ActivitySnapshot,
): ActivityChanges {
  const categories = new Set<ActivityChangeCategory>();
  const previousValues: Partial<ActivitySnapshot> = {};
  const newValues: Partial<ActivitySnapshot> = {};
  const record = <F extends TrackedField>(field: F) => {
    previousValues[field] = before[field];
    newValues[field] = after[field];
  };
  for (const field of Object.keys(CATEGORY_OF) as TrackedField[]) {
    const changed =
      field === 'status'
        ? // The other statuses follow from the dates, nobody chose them.
          isCancelled(before) !== isCancelled(after)
        : String(before[field]) !== String(after[field]);
    if (!changed) continue;
    categories.add(CATEGORY_OF[field]);
    record(field);
  }
  return { categories, previousValues, newValues };
}

const isCancelled = (snapshot: ActivitySnapshot): boolean =>
  snapshot.status === ActivityStatus.CANCELLED;

/** The single label the history shows for an update. */
export function activityChangeLabel({
  categories,
  newValues,
}: ActivityChanges): string {
  if (categories.has('status')) {
    return newValues.status === ActivityStatus.CANCELLED
      ? 'CANCELLED'
      : 'REOPENED';
  }
  // A new date often comes with a new place: that is still a reschedule.
  const named = [...categories].filter(
    (category) => !(category === 'location' && categories.has('date')),
  );
  return named.length === 1
    ? LABEL_OF[named[0] as keyof typeof LABEL_OF]
    : 'UPDATED';
}

/**
 * Single decision point for which domain event and success code an update produces.
 */
export function resolveUpdateOutcome(
  nextStatus: ActivityStatus,
  previousStatus: ActivityStatus,
): {
  event: (typeof AppEvent)[keyof typeof AppEvent];
  successCode: SuccessCode;
} {
  if (nextStatus === ActivityStatus.CANCELLED) {
    return {
      // Editing an activity that was already cancelled is not a new cancellation.
      event:
        previousStatus === ActivityStatus.CANCELLED
          ? AppEvent.ACTIVITY_UPDATED
          : AppEvent.ACTIVITY_CANCELLED,
      successCode: SuccessCode.ACTIVITY_CANCELLED,
    };
  }
  if (previousStatus === ActivityStatus.CANCELLED) {
    return {
      event: AppEvent.ACTIVITY_REOPENED,
      successCode: SuccessCode.ACTIVITY_REOPENED,
    };
  }
  if (nextStatus === ActivityStatus.COMPLETED) {
    return {
      event: AppEvent.ACTIVITY_COMPLETED,
      successCode: SuccessCode.ACTIVITY_CLOSED,
    };
  }
  return {
    event: AppEvent.ACTIVITY_UPDATED,
    successCode: SuccessCode.ACTIVITY_UPDATED,
  };
}
