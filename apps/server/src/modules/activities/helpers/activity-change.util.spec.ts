import { ActivityStatus, SuccessCode } from '@jrs/shared';
import { Types } from 'mongoose';
import { AppEvent } from '../../notifications/events/app.events';
import {
  type ActivityChangeCategory,
  ActivityChangeTracker,
  classifyActivityChangeType,
  deriveActivityStatus,
  resolveStatusAfterUpdate,
  resolveUpdateOutcome,
} from './activity-change.util';

const PAST = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
const FUTURE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

describe('deriveActivityStatus', () => {
  it('returns SCHEDULED for future activities', () => {
    expect(deriveActivityStatus(FUTURE, FUTURE)).toBe(ActivityStatus.SCHEDULED);
  });

  it('returns IN_PROGRESS while within the window', () => {
    const start = new Date(Date.now() - 60_000);
    const end = new Date(Date.now() + 60_000);
    expect(deriveActivityStatus(start, end)).toBe(ActivityStatus.IN_PROGRESS);
  });

  it('returns COMPLETED after the end date', () => {
    expect(deriveActivityStatus(PAST, PAST)).toBe(ActivityStatus.COMPLETED);
  });
});

describe('ActivityChangeTracker', () => {
  it('records nothing when incoming is undefined', () => {
    const diff = new ActivityChangeTracker();
    diff.text('title', 'details', 'Old', undefined, jest.fn());
    expect(diff.hasChanges).toBe(false);
    expect(diff.categories.size).toBe(0);
  });

  it('records text change with previous and new values', () => {
    const diff = new ActivityChangeTracker();
    const assign = jest.fn();
    diff.text('title', 'details', 'Old', 'New', assign);
    expect(assign).toHaveBeenCalledWith('New');
    expect(diff.previousValues.title).toBe('Old');
    expect(diff.newValues.title).toBe('New');
    expect(diff.categories.has('details')).toBe(true);
  });

  it('skips text change when values are equal', () => {
    const diff = new ActivityChangeTracker();
    diff.text('title', 'details', 'Same', 'Same', jest.fn());
    expect(diff.hasChanges).toBe(false);
  });

  it('compares dates by instant, not string format', () => {
    const diff = new ActivityChangeTracker();
    const current = new Date('2026-03-15T15:00:00.000Z');
    diff.date(
      'startDate',
      'date',
      current,
      '2026-03-15T16:00:00.000+01:00', // same instant, different offset
      jest.fn(),
    );
    expect(diff.hasChanges).toBe(false);
  });

  it('records ISO strings for date changes and runs validate only on change', () => {
    const diff = new ActivityChangeTracker();
    const assign = jest.fn();
    const validate = jest.fn();
    const current = new Date('2026-03-15T15:00:00.000Z');
    diff.date(
      'startDate',
      'date',
      current,
      '2026-03-20T10:00:00.000Z',
      assign,
      validate,
    );
    expect(validate).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(new Date('2026-03-20T10:00:00.000Z'));
    expect(diff.previousValues.startDate).toBe('2026-03-15T15:00:00.000Z');
    expect(diff.newValues.startDate).toBe('2026-03-20T10:00:00.000Z');
    expect(diff.categories.has('date')).toBe(true);
  });

  it('does not run validate when the date is unchanged', () => {
    const diff = new ActivityChangeTracker();
    const validate = jest.fn();
    const current = new Date('2026-03-15T15:00:00.000Z');
    diff.date(
      'startDate',
      'date',
      current,
      '2026-03-15T15:00:00.000Z',
      jest.fn(),
      validate,
    );
    expect(validate).not.toHaveBeenCalled();
  });

  it('compares refs by string form', () => {
    const diff = new ActivityChangeTracker();
    const id = new Types.ObjectId();
    const assign = jest.fn();
    diff.ref(
      'townId',
      'location',
      id,
      new Types.ObjectId(id.toString()),
      assign,
    );
    expect(diff.hasChanges).toBe(false);

    const other = new Types.ObjectId();
    diff.ref('townId', 'location', id, other, assign);
    expect(assign).toHaveBeenCalledWith(other);
    expect(diff.previousValues.townId).toBe(id.toString());
    expect(diff.newValues.townId).toBe(other.toString());
    expect(diff.categories.has('location')).toBe(true);
  });

  it('records literal changes by identity', () => {
    const diff = new ActivityChangeTracker();
    const assign = jest.fn();
    diff.literal(
      'status',
      'status',
      ActivityStatus.SCHEDULED,
      ActivityStatus.COMPLETED,
      assign,
    );
    expect(assign).toHaveBeenCalledWith(ActivityStatus.COMPLETED);
    expect(diff.previousValues.status).toBe(ActivityStatus.SCHEDULED);
    expect(diff.categories.has('status')).toBe(true);

    const diff2 = new ActivityChangeTracker();
    diff2.literal(
      'status',
      'status',
      ActivityStatus.SCHEDULED,
      ActivityStatus.SCHEDULED,
      jest.fn(),
    );
    expect(diff2.hasChanges).toBe(false);
  });

  it('compares id sets order-insensitively', () => {
    const diff = new ActivityChangeTracker();
    const a = new Types.ObjectId();
    const b = new Types.ObjectId();
    const assign = jest.fn();
    diff.idSet('includedTownIds', 'participants', [a, b], [b, a], assign);
    expect(diff.hasChanges).toBe(false);

    const c = new Types.ObjectId();
    diff.idSet('includedTownIds', 'participants', [a, b], [a, c], assign);
    expect(assign).toHaveBeenCalledWith([a, c]);
    expect(diff.previousValues.includedTownIds).toEqual(
      [a.toString(), b.toString()].sort(),
    );
    expect(diff.categories.has('participants')).toBe(true);
  });

  it('supports a custom compare transform (notes trim semantics)', () => {
    const diff = new ActivityChangeTracker();
    diff.text(
      'notes',
      'details',
      '  padded  ',
      'padded',
      jest.fn(),
      (v) => v?.trim() || '',
    );
    expect(diff.hasChanges).toBe(false);

    const diff2 = new ActivityChangeTracker();
    const assign = jest.fn();
    diff2.text(
      'notes',
      'details',
      'old',
      'new',
      assign,
      (v) => v?.trim() || '',
    );
    expect(assign).toHaveBeenCalledWith('new');
    expect(diff2.previousValues.notes).toBe('old');
  });

  it('aggregates multiple fields into shared categories', () => {
    const diff = new ActivityChangeTracker();
    diff.text('title', 'details', 'a', 'b', jest.fn());
    diff.text('notes', 'details', 'x', 'y', jest.fn());
    diff.literal(
      'status',
      'status',
      ActivityStatus.SCHEDULED,
      ActivityStatus.COMPLETED,
      jest.fn(),
    );
    expect(diff.categories.size).toBe(2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.previousValues).toEqual({
      title: 'a',
      notes: 'x',
      status: ActivityStatus.SCHEDULED,
    });
  });
});

describe('resolveStatusAfterUpdate', () => {
  const base = {
    status: ActivityStatus.SCHEDULED,
    startDate: FUTURE,
    endDate: FUTURE,
  };

  it('returns CANCELLED when cancellation is requested', () => {
    expect(resolveStatusAfterUpdate(base, ActivityStatus.CANCELLED)).toBe(
      ActivityStatus.CANCELLED,
    );
  });

  it('recomputes from dates for live activities', () => {
    const past = {
      status: ActivityStatus.SCHEDULED,
      startDate: PAST,
      endDate: PAST,
    };
    expect(resolveStatusAfterUpdate(past)).toBe(ActivityStatus.COMPLETED);
  });

  it('ignores non-cancelled requested status for live activities', () => {
    const past = {
      status: ActivityStatus.IN_PROGRESS,
      startDate: PAST,
      endDate: PAST,
    };
    expect(resolveStatusAfterUpdate(past, ActivityStatus.SCHEDULED)).toBe(
      ActivityStatus.COMPLETED,
    );
  });

  it('keeps CANCELLED when no status is requested', () => {
    const cancelled = { ...base, status: ActivityStatus.CANCELLED };
    expect(resolveStatusAfterUpdate(cancelled)).toBe(ActivityStatus.CANCELLED);
  });

  it('reopens a cancelled activity only when a status is explicitly sent', () => {
    const cancelledPast = {
      status: ActivityStatus.CANCELLED,
      startDate: PAST,
      endDate: PAST,
    };
    expect(
      resolveStatusAfterUpdate(cancelledPast, ActivityStatus.SCHEDULED),
    ).toBe(ActivityStatus.COMPLETED);
    expect(resolveStatusAfterUpdate(cancelledPast)).toBe(
      ActivityStatus.CANCELLED,
    );
  });
});

describe('classifyActivityChangeType', () => {
  const SCHEDULED = ActivityStatus.SCHEDULED;
  const COMPLETED = ActivityStatus.COMPLETED;
  const categories = (...cats: ActivityChangeCategory[]) => new Set(cats);

  it('classifies each single-cause change', () => {
    expect(
      classifyActivityChangeType(categories('date'), SCHEDULED, COMPLETED),
    ).toBe('RESCHEDULED');
    expect(
      classifyActivityChangeType(categories('location'), SCHEDULED, COMPLETED),
    ).toBe('LOCATION_CHANGED');
    expect(
      classifyActivityChangeType(categories('type'), SCHEDULED, COMPLETED),
    ).toBe('TYPE_CHANGED');
    expect(
      classifyActivityChangeType(
        categories('participants'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('PARTICIPANTS_CHANGED');
    expect(
      classifyActivityChangeType(categories('details'), SCHEDULED, COMPLETED),
    ).toBe('DETAILS_CHANGED');
    expect(
      classifyActivityChangeType(categories('status'), SCHEDULED, COMPLETED),
    ).toBe('STATUS_CHANGED');
  });

  it('prioritizes CANCELLED and REOPENED', () => {
    expect(
      classifyActivityChangeType(
        categories('status', 'date'),
        COMPLETED,
        ActivityStatus.CANCELLED,
      ),
    ).toBe('CANCELLED');
    expect(
      classifyActivityChangeType(
        categories('status'),
        ActivityStatus.CANCELLED,
        COMPLETED,
      ),
    ).toBe('REOPENED');
  });

  it('preserves asymmetric exclusion quirks', () => {
    // status and location do not block RESCHEDULED
    expect(
      classifyActivityChangeType(
        categories('date', 'location'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('RESCHEDULED');
    expect(
      classifyActivityChangeType(
        categories('date', 'status'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('RESCHEDULED');
    // status does not block the detail/type/participant labels
    expect(
      classifyActivityChangeType(
        categories('details', 'status'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('DETAILS_CHANGED');
    expect(
      classifyActivityChangeType(
        categories('location', 'status'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('LOCATION_CHANGED');
    expect(
      classifyActivityChangeType(
        categories('type', 'status'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('TYPE_CHANGED');
    expect(
      classifyActivityChangeType(
        categories('participants', 'status'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('PARTICIPANTS_CHANGED');
  });

  it('falls back to STATUS_CHANGED or UPDATED for mixed changes', () => {
    expect(
      classifyActivityChangeType(
        categories('status', 'date', 'type'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('STATUS_CHANGED');
    expect(
      classifyActivityChangeType(
        categories('date', 'type'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('UPDATED');
    expect(
      classifyActivityChangeType(
        categories('date', 'participants', 'details'),
        SCHEDULED,
        COMPLETED,
      ),
    ).toBe('UPDATED');
    expect(classifyActivityChangeType(categories(), SCHEDULED, COMPLETED)).toBe(
      'UPDATED',
    );
  });
});

describe('resolveUpdateOutcome', () => {
  it('maps cancelled result to cancelled event and code', () => {
    expect(
      resolveUpdateOutcome(ActivityStatus.CANCELLED, ActivityStatus.SCHEDULED),
    ).toEqual({
      event: AppEvent.ACTIVITY_CANCELLED,
      successCode: SuccessCode.ACTIVITY_CANCELLED,
    });
  });

  it('maps reopen to reopened event and code', () => {
    expect(
      resolveUpdateOutcome(ActivityStatus.COMPLETED, ActivityStatus.CANCELLED),
    ).toEqual({
      event: AppEvent.ACTIVITY_REOPENED,
      successCode: SuccessCode.ACTIVITY_REOPENED,
    });
  });

  it('maps completed result to completed event and closed code', () => {
    expect(
      resolveUpdateOutcome(ActivityStatus.COMPLETED, ActivityStatus.SCHEDULED),
    ).toEqual({
      event: AppEvent.ACTIVITY_COMPLETED,
      successCode: SuccessCode.ACTIVITY_CLOSED,
    });
  });

  it('maps anything else to updated event and code', () => {
    expect(
      resolveUpdateOutcome(
        ActivityStatus.IN_PROGRESS,
        ActivityStatus.SCHEDULED,
      ),
    ).toEqual({
      event: AppEvent.ACTIVITY_UPDATED,
      successCode: SuccessCode.ACTIVITY_UPDATED,
    });
  });
});
