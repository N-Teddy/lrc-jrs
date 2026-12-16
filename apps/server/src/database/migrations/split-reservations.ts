import type { Connection, Types } from 'mongoose';

interface OldReservations {
  activityId: Types.ObjectId;
  reservations?: Array<{
    fullName: string;
    normalizedName: string;
    townId?: Types.ObjectId;
    memberId?: Types.ObjectId;
    reservedAt?: Date;
  }>;
}

/**
 * An activity's reservations used to be one record with a list. Each one now
 * has its own record. Like the steps in `split-user`, this copies first and
 * removes second, so an interrupted run can simply be started again.
 */
export async function splitReservations(
  connection: Connection,
  { apply }: { apply: boolean },
): Promise<number> {
  const old = connection.collection<OldReservations>('activityreservations');
  const reservations = connection.collection('reservations');
  let moved = 0;
  for await (const { _id, activityId, reservations: list = [] } of old.find()) {
    moved += list.length;
    if (!apply) continue;
    for (const { normalizedName, reservedAt, ...details } of list) {
      const at = reservedAt ?? _id.getTimestamp();
      await reservations.updateOne(
        { activityId, normalizedName },
        {
          $setOnInsert: {
            ...details,
            reservedAt: at,
            createdAt: at,
            updatedAt: at,
          },
        },
        { upsert: true },
      );
    }
    await old.deleteOne({ _id });
  }
  return moved;
}
