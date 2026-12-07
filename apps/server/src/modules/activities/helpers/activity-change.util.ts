import { ActivityStatus, SuccessCode } from '@jrs/shared';
import { AppEvent } from '../../notifications/events/app.events';

export type ActivityChangeCategory =
  | 'date'
  | 'location'
  | 'status'
  | 'type'
  | 'participants'
  | 'details';

/**
 * Derives activity status purely from its schedule window.
 */
export function deriveActivityStatus(
  startDate: Date,
  endDate: Date,
): ActivityStatus {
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
 * Computes the status an activity should have after an update.
 * CANCELLED is the only manually-set status; everything else derives from dates.
 * A cancelled activity only reopens when the client explicitly sends a status.
 */
export function resolveStatusAfterUpdate(
  activity: { status: ActivityStatus; startDate: Date; endDate: Date },
  requestedStatus?: ActivityStatus,
): ActivityStatus {
  if (requestedStatus === ActivityStatus.CANCELLED) {
    return ActivityStatus.CANCELLED;
  }
  if (activity.status === ActivityStatus.CANCELLED) {
    return requestedStatus
      ? deriveActivityStatus(activity.startDate, activity.endDate)
      : ActivityStatus.CANCELLED;
  }
  return deriveActivityStatus(activity.startDate, activity.endDate);
}

interface ChangeTypeRule {
  type: string;
  requires: ActivityChangeCategory;
  excludes: readonly ActivityChangeCategory[];
}

// Priority-ordered classification rules. Note: 'status' and 'location' are
// intentionally not excluded from earlier rules — preserves legacy semantics
// where e.g. date+status still classifies as RESCHEDULED.
const CHANGE_TYPE_RULES: readonly ChangeTypeRule[] = [
  {
    type: 'RESCHEDULED',
    requires: 'date',
    excludes: ['type', 'participants', 'details'],
  },
  {
    type: 'LOCATION_CHANGED',
    requires: 'location',
    excludes: ['date', 'type', 'participants', 'details'],
  },
  {
    type: 'TYPE_CHANGED',
    requires: 'type',
    excludes: ['date', 'location', 'participants', 'details'],
  },
  {
    type: 'PARTICIPANTS_CHANGED',
    requires: 'participants',
    excludes: ['date', 'location', 'type', 'details'],
  },
  {
    type: 'DETAILS_CHANGED',
    requires: 'details',
    excludes: ['date', 'location', 'type', 'participants'],
  },
  { type: 'STATUS_CHANGED', requires: 'status', excludes: [] },
];

/**
 * Maps the set of changed categories to a single audit changeType label.
 */
export function classifyActivityChangeType(
  categories: ReadonlySet<ActivityChangeCategory>,
  previousStatus: ActivityStatus,
  nextStatus: ActivityStatus,
): string {
  if (nextStatus === ActivityStatus.CANCELLED && categories.has('status')) {
    return 'CANCELLED';
  }
  if (previousStatus === ActivityStatus.CANCELLED && categories.has('status')) {
    return 'REOPENED';
  }
  for (const rule of CHANGE_TYPE_RULES) {
    if (!categories.has(rule.requires)) continue;
    if (rule.excludes.some((c) => categories.has(c))) continue;
    return rule.type;
  }
  return 'UPDATED';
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
      event: AppEvent.ACTIVITY_CANCELLED,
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

/**
 * Accumulates field-level changes for an activity update: detects real
 * differences, assigns new values, and records audit previous/new values
 * grouped by change category.
 */
export class ActivityChangeTracker {
  readonly previousValues: Record<string, any> = {};
  readonly newValues: Record<string, any> = {};
  private readonly changedCategories = new Set<ActivityChangeCategory>();

  get categories(): ReadonlySet<ActivityChangeCategory> {
    return this.changedCategories;
  }

  get hasChanges(): boolean {
    return this.changedCategories.size > 0;
  }

  private mark(
    field: string,
    category: ActivityChangeCategory,
    previous: unknown,
    next: unknown,
  ): void {
    this.changedCategories.add(category);
    this.previousValues[field] = previous;
    this.newValues[field] = next;
  }

  /**
   * Date field: compares by instant, stores ISO strings, optional validation
   * runs only when the value actually changes.
   */
  date(
    field: string,
    category: ActivityChangeCategory,
    current: Date,
    incomingIso: string | undefined,
    assign: (value: Date) => void,
    validate?: (value: Date) => void,
  ): void {
    if (incomingIso === undefined) return;
    const next = new Date(incomingIso);
    if (current.toISOString() === next.toISOString()) return;
    validate?.(next);
    this.mark(field, category, current.toISOString(), next.toISOString());
    assign(next);
  }

  /**
   * Reference field (town ids): compares by string form, stores id strings.
   */
  ref<T>(
    field: string,
    category: ActivityChangeCategory,
    current: unknown,
    incoming: T | undefined,
    assign: (value: T) => void,
  ): void {
    if (incoming === undefined || incoming === null) return;
    const currentKey = String(current ?? '');
    const incomingKey = String(incoming);
    if (currentKey === incomingKey) return;
    this.mark(field, category, currentKey, incomingKey);
    assign(incoming);
  }

  /**
   * Scalar string field. `compare` optionally normalizes both sides for the
   * equality check only (audit values keep the raw incoming value).
   */
  text(
    field: string,
    category: ActivityChangeCategory,
    current: string | undefined,
    incoming: string | undefined,
    assign: (value: string) => void,
    compare?: (value: string | undefined) => string,
  ): void {
    if (incoming === undefined) return;
    const normalize = compare ?? ((v: string | undefined) => v ?? '');
    if (normalize(current) === normalize(incoming)) return;
    this.mark(field, category, current ?? '', incoming);
    assign(incoming);
  }

  /**
   * Identity-compared field (enums).
   */
  literal<T>(
    field: string,
    category: ActivityChangeCategory,
    current: T,
    incoming: T | undefined,
    assign: (value: T) => void,
  ): void {
    if (incoming === undefined || Object.is(current, incoming)) return;
    this.mark(field, category, current, incoming);
    assign(incoming);
  }

  /**
   * Id-array field: order-insensitive comparison, stores sorted id strings.
   */
  idSet<T extends { toString(): string }>(
    field: string,
    category: ActivityChangeCategory,
    current: readonly T[] | undefined,
    incoming: T[] | undefined,
    assign: (value: T[]) => void,
  ): void {
    if (incoming === undefined) return;
    const currentIds = (current ?? []).map(String).sort();
    const incomingIds = incoming.map(String).sort();
    const equal =
      currentIds.length === incomingIds.length &&
      currentIds.every((id, i) => id === incomingIds[i]);
    if (equal) return;
    this.mark(field, category, currentIds, incomingIds);
    assign(incoming);
  }
}
