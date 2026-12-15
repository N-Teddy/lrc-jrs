import type { Connection, Types } from 'mongoose';

/**
 * Moves what used to be embedded in a user into collections of its own.
 * Every step copies first and removes second, and never overwrites a record
 * that is already in the new collection. An interrupted run can therefore
 * simply be started again. Each step returns how many records it moves.
 */

interface OldPushToken {
  token: string;
  platform: string;
  deviceName?: string;
  updatedAt?: Date;
}

export async function movePushDevices(
  connection: Connection,
  { apply }: { apply: boolean },
): Promise<number> {
  const users = connection.collection<{ pushTokens?: OldPushToken[] }>('users');
  const devices = connection.collection('pushdevices');
  let moved = 0;
  for await (const user of users.find(
    { 'pushTokens.0': { $exists: true } },
    { projection: { pushTokens: 1 } },
  )) {
    const tokens = user.pushTokens ?? [];
    moved += tokens.length;
    if (!apply) continue;
    for (const { token, platform, deviceName, updatedAt } of tokens) {
      const at = updatedAt ?? new Date();
      await devices.updateOne(
        { token },
        {
          $setOnInsert: {
            userId: user._id as Types.ObjectId,
            platform,
            ...(deviceName ? { deviceName } : {}),
            createdAt: at,
            updatedAt: at,
          },
        },
        { upsert: true },
      );
    }
  }
  if (apply) {
    await users.updateMany(
      { pushTokens: { $exists: true } },
      { $unset: { pushTokens: '' } },
    );
  }
  return moved;
}
