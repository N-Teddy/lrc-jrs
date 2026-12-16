import {
  AttendanceStatus,
  type IMemberAttendanceHistoryItem,
  type IMemberAttendanceHistoryResponse,
  type IMemberVisitedHub,
  type MemberEngagementLevel,
} from '@jrs/shared';

/** How many of the latest activities say how engaged someone is now. */
const RECENT_LENGTH = 5;

const isPresent = (item: IMemberAttendanceHistoryItem): boolean =>
  item.status === AttendanceStatus.PRESENT;

/** Other towns where the member came to an activity, and how often. */
export function visitedHubs(
  items: readonly IMemberAttendanceHistoryItem[],
): IMemberVisitedHub[] {
  const hubs = new Map<string, IMemberVisitedHub>();
  for (const item of items) {
    if (!item.isExternal || !isPresent(item)) continue;
    const hub = hubs.get(item.townId) ?? {
      townId: item.townId,
      townName: item.townName || 'External Hub',
      townCode: item.townCode || 'EXT',
      visitCount: 0,
    };
    hub.visitCount++;
    hubs.set(item.townId, hub);
  }
  return [...hubs.values()];
}

/** Streaks and engagement level, from a history given newest first. */
export function engagement(
  items: readonly IMemberAttendanceHistoryItem[],
): Pick<
  IMemberAttendanceHistoryResponse,
  | 'consecutiveAttended'
  | 'consecutiveMissed'
  | 'recentTurnoutRatio'
  | 'engagementLevel'
> {
  const cameLast = items.length > 0 && isPresent(items[0]);
  const change = items.findIndex((item) => isPresent(item) !== cameLast);
  const streak = change === -1 ? items.length : change;
  const consecutiveMissed = cameLast ? 0 : streak;

  const recent = items.slice(0, RECENT_LENGTH);
  const recentPresent = recent.filter(isPresent).length;
  return {
    consecutiveAttended: cameLast ? streak : 0,
    consecutiveMissed,
    recentTurnoutRatio: `${recentPresent}/${recent.length}`,
    engagementLevel: engagementLevel(
      consecutiveMissed,
      recentPresent,
      recent.length,
    ),
  };
}

function engagementLevel(
  consecutiveMissed: number,
  recentPresent: number,
  recentTotal: number,
): MemberEngagementLevel {
  if (recentTotal === 0) return 'NEW';
  if (consecutiveMissed >= 2) return 'NEEDS_FOLLOW_UP';
  const recentRate = (recentPresent / recentTotal) * 100;
  if (recentRate >= 70) return 'COMMITTED';
  return recentRate >= 40 ? 'OCCASIONAL' : 'IRREGULAR';
}
