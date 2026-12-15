import type { Connection } from 'mongoose';
import { AccountStatus } from '../../shared/enums';

export interface NormalizeSchemaSummary {
  /** Flagged as revoked while `account.status` said otherwise. */
  revokedStatusFixed: number;
  /** Access was restored but `account.status` still said REVOKED. */
  restoredStatusFixed: number;
  /** Role is PC but the old flag was off: these now count as active PCs. */
  inactivePcsNowCounted: number;
  /** Single `report` missing from the `reports` list. */
  reportsMoved: number;
  usersCleaned: number;
  townsCleaned: number;
  activitiesCleaned: number;
  attendancesCleaned: number;
}

const FLAGGED_REVOKED = {
  'account.isAccessRevoked': true,
  'account.status': { $ne: AccountStatus.REVOKED },
};
const FLAGGED_RESTORED = {
  'account.isAccessRevoked': false,
  'account.status': AccountStatus.REVOKED,
  isAnonymized: { $ne: true },
};
const UNLISTED_REPORT = {
  'report.fileId': { $exists: true },
  $expr: {
    $not: {
      $in: ['$report.fileId', { $ifNull: ['$reports.fileId', []] }],
    },
  },
};

const LEGACY_USERS = {
  $or: [
    { 'account.isAccessRevoked': { $exists: true } },
    { isActivePC: { $exists: true } },
  ],
};
const LEGACY_TOWNS = { activePcCount: { $exists: true } };
const LEGACY_ACTIVITIES = { report: { $exists: true } };
const LEGACY_ATTENDANCES = {
  $or: ['isLocked', 'lockedAt', 'lockedBy', 'lockReason'].map((field) => ({
    [field]: { $exists: true },
  })),
};

const OBSOLETE_INDEXES: Record<string, string[]> = {
  users: ['isActivePC_1', 'homeTownId_1_isActivePC_1'],
  activities: ['isDeleted_1_endDate_1_report.fileId_1'],
  attendances: ['isLocked_1'],
};

/**
 * Moves data out of the duplicated fields that the schemas no longer have,
 * then removes those fields. Values are always copied before the old field is
 * dropped, so an interrupted run can simply be started again.
 */
export async function normalizeSchema(
  connection: Connection,
  { apply }: { apply: boolean },
): Promise<NormalizeSchemaSummary> {
  const users = connection.collection('users');
  const towns = connection.collection('towns');
  const activities = connection.collection('activities');
  const attendances = connection.collection('attendances');

  const summary: NormalizeSchemaSummary = {
    revokedStatusFixed: await users.countDocuments(FLAGGED_REVOKED),
    restoredStatusFixed: await users.countDocuments(FLAGGED_RESTORED),
    inactivePcsNowCounted: await users.countDocuments({
      role: 'PC',
      isActivePC: false,
    }),
    reportsMoved: await activities.countDocuments(UNLISTED_REPORT),
    usersCleaned: await users.countDocuments(LEGACY_USERS),
    townsCleaned: await towns.countDocuments(LEGACY_TOWNS),
    activitiesCleaned: await activities.countDocuments(LEGACY_ACTIVITIES),
    attendancesCleaned: await attendances.countDocuments(LEGACY_ATTENDANCES),
  };
  if (!apply) return summary;

  await users.updateMany(FLAGGED_REVOKED, {
    $set: { 'account.status': AccountStatus.REVOKED },
  });
  await users.updateMany(FLAGGED_RESTORED, [
    {
      $set: {
        'account.status': {
          $cond: [
            { $eq: ['$isTemporaryPassword', true] },
            AccountStatus.MUST_CHANGE_PASSWORD,
            AccountStatus.ACTIVE,
          ],
        },
      },
    },
  ]);
  await users.updateMany(LEGACY_USERS, {
    $unset: { 'account.isAccessRevoked': '', isActivePC: '' },
  });

  await towns.updateMany(LEGACY_TOWNS, { $unset: { activePcCount: '' } });

  await activities.updateMany(UNLISTED_REPORT, [
    {
      $set: {
        reports: {
          $concatArrays: [{ $ifNull: ['$reports', []] }, ['$report']],
        },
      },
    },
  ]);
  await activities.updateMany(LEGACY_ACTIVITIES, { $unset: { report: '' } });

  await attendances.updateMany(LEGACY_ATTENDANCES, {
    $unset: { isLocked: '', lockedAt: '', lockedBy: '', lockReason: '' },
  });

  const existing = (await connection.listCollections()).map(({ name }) => name);
  for (const [name, obsolete] of Object.entries(OBSOLETE_INDEXES)) {
    if (!existing.includes(name)) continue;
    const collection = connection.collection(name);
    for (const index of await collection.indexes()) {
      if (index.name && obsolete.includes(index.name)) {
        await collection.dropIndex(index.name);
      }
    }
  }
  return summary;
}

/**
 * Refuses to start on data that still has the old fields. Without this check
 * an account revoked only through the old flag would be let back in.
 */
export async function assertSchemaNormalized(
  connection: Connection,
): Promise<void> {
  const [user, activity] = await Promise.all([
    connection.collection('users').findOne(LEGACY_USERS),
    connection.collection('activities').findOne(LEGACY_ACTIVITIES),
  ]);
  if (user || activity) {
    throw new Error(
      'The database still uses the old schema. Back it up, then run ' +
        '"pnpm --filter @jrs/server db:normalize --apply" before starting the server.',
    );
  }
}
