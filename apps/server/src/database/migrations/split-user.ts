import { Logger } from '@nestjs/common';
import { type Connection, Types } from 'mongoose';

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

interface OldTransfer {
  fromTownId: string;
  toTownId: string;
  transferredAt: string;
  transferredBy: string;
  reason?: string;
}

/**
 * Town IDs were stored as text, and the oldest ones may be town codes. An
 * entry whose town can't be found stays on the user, so that nothing is lost.
 */
export async function moveTransfers(
  connection: Connection,
  { apply }: { apply: boolean },
): Promise<number> {
  const users = connection.collection<{ transferHistory?: OldTransfer[] }>(
    'users',
  );
  const transfers = connection.collection('towntransfers');
  const towns = await connection
    .collection<{ code?: string }>('towns')
    .find({}, { projection: { code: 1 } })
    .toArray();
  const idByCode = new Map(towns.map((town) => [town.code, town._id]));
  const townIdOf = (value: string): Types.ObjectId | undefined =>
    /^[a-f\d]{24}$/i.test(value)
      ? new Types.ObjectId(value)
      : (idByCode.get(value) as Types.ObjectId | undefined);

  let moved = 0;
  let kept = 0;
  for await (const user of users.find(
    { 'transferHistory.0': { $exists: true } },
    { projection: { transferHistory: 1 } },
  )) {
    const unresolved: OldTransfer[] = [];
    for (const transfer of user.transferHistory ?? []) {
      const fromTownId = townIdOf(transfer.fromTownId);
      const toTownId = townIdOf(transfer.toTownId);
      const transferredAt = new Date(transfer.transferredAt);
      if (!fromTownId || !toTownId || Number.isNaN(+transferredAt)) {
        unresolved.push(transfer);
        continue;
      }
      moved++;
      if (!apply) continue;
      await transfers.updateOne(
        {
          memberId: user._id as Types.ObjectId,
          fromTownId,
          toTownId,
          transferredAt,
        },
        {
          $setOnInsert: {
            transferredBy: transfer.transferredBy,
            ...(transfer.reason ? { reason: transfer.reason } : {}),
            createdAt: transferredAt,
            updatedAt: transferredAt,
          },
        },
        { upsert: true },
      );
    }
    kept += unresolved.length;
    if (apply) {
      await users.updateOne(
        { _id: user._id },
        unresolved.length
          ? { $set: { transferHistory: unresolved } }
          : { $unset: { transferHistory: '' } },
      );
    }
  }
  if (apply) {
    await users.updateMany(
      { transferHistory: { $size: 0 } },
      { $unset: { transferHistory: '' } },
    );
  }
  if (kept) {
    new Logger('SplitUser').warn(
      `${kept} old transfer(s) name an unknown town or date. They stay on the user as "transferHistory" and are not shown in the app.`,
    );
  }
  return moved;
}

const OLD_PASSWORD_FIELDS = [
  'passwordHash',
  'tempPasswordHash',
  'tempPasswordExpiresAt',
];

interface OldPasswordUser {
  isTemporaryPassword?: boolean;
  passwordHash?: string;
  tempPasswordHash?: string;
  tempPasswordExpiresAt?: Date;
}

/** A person has one valid password, so only that hash is kept. */
export async function moveCredentials(
  connection: Connection,
  { apply }: { apply: boolean },
): Promise<number> {
  const users = connection.collection<OldPasswordUser>('users');
  const credentials = connection.collection('usercredentials');
  let moved = 0;
  for await (const user of users.find(
    {
      $or: OLD_PASSWORD_FIELDS.map((field) => ({ [field]: { $exists: true } })),
    },
    {
      projection: {
        isTemporaryPassword: 1,
        passwordHash: 1,
        tempPasswordHash: 1,
        tempPasswordExpiresAt: 1,
      },
    },
  )) {
    const passwordHash =
      (user.isTemporaryPassword && user.tempPasswordHash) || user.passwordHash;
    const expiresAt = user.isTemporaryPassword
      ? user.tempPasswordExpiresAt
      : undefined;
    if (passwordHash) moved++;
    if (!apply) continue;
    if (passwordHash) {
      const now = new Date();
      await credentials.updateOne(
        { userId: user._id as Types.ObjectId },
        {
          $setOnInsert: {
            passwordHash,
            ...(expiresAt ? { expiresAt } : {}),
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true },
      );
    }
    await users.updateOne(
      { _id: user._id },
      {
        $unset: {
          passwordHash: '',
          tempPasswordHash: '',
          tempPasswordExpiresAt: '',
        },
      },
    );
  }
  return moved;
}
