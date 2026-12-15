import { ActivityType } from '@jrs/shared';

/** A counter at zero for every activity type. */
export function emptyActivityTypeCounts(): Record<ActivityType, number> {
  return Object.fromEntries(
    Object.values(ActivityType).map((type) => [type, 0]),
  ) as Record<ActivityType, number>;
}
