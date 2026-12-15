import type { QueryFilter, Types } from 'mongoose';
import type { ActivityDocument } from '../../../database/schemas';

/** Activities these towns take part in: as host, venue or included town. */
export function activityTownFilter(
  townIds: readonly Types.ObjectId[],
): QueryFilter<ActivityDocument> {
  return {
    $or: [
      { hostTownId: { $in: townIds } },
      { townId: { $in: townIds } },
      { includedTownIds: { $in: townIds } },
    ],
  };
}
