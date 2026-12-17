import { ActivityStatus } from '@jrs/shared';
import { Logger } from '@nestjs/common';
import type { Connection } from 'mongoose';
import { normalizeName } from '../../core/utils/normalize-name.util';
import { AccountStatus } from '../../shared/enums';
import { splitReservations } from './split-reservations';
import { moveCredentials, movePushDevices, moveTransfers } from './split-user';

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
  /** Stored status replaced by `isCancelled`; the rest follows from dates. */
  activityStatusesMoved: number;
  reservationLinksCleaned: number;
  attendancesCleaned: number;
  /** References stored as text, which lookups by ObjectId never match. */
  textReferencesFixed: number;
  /** Moved from the user to a collection of their own. */
  pushDevicesMoved: number;
  transfersMoved: number;
  credentialsMoved: number;
  /** Moved from a list per activity to a record each. */
  reservationsMoved: number;
  /** Given the accent-free name that member search reads. */
  searchNamesAdded: number;
  /** Integration dates stored as MM-YYYY, now YYYY-MM-01 like the rest. */
  integrationDatesFixed: number;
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

const WITHOUT_SEARCH_NAME = { searchName: { $exists: false } };
const MONTH_YEAR_INTEGRATION = {
  integrationDate: { $regex: /^(0[1-9]|1[0-2])-\d{4}$/ },
};

const LEGACY_USERS = {
  $or: [
    { 'account.isAccessRevoked': { $exists: true } },
    { isActivePC: { $exists: true } },
  ],
};
const LEGACY_TOWNS = {
  $or: [
    { activePcCount: { $exists: true } },
    { pcAppointmentLockId: { $exists: true } },
  ],
};
const LEGACY_ACTIVITIES = {
  $or: [
    { report: { $exists: true } },
    { attendanceMutationId: { $exists: true } },
  ],
};
const STORED_STATUS = {
  $or: [{ status: { $exists: true } }, { isCancelled: { $exists: false } }],
};
const LEGACY_RESERVATION_LINKS = { expiresAt: { $exists: true } };
const LEGACY_ATTENDANCES = {
  $or: ['isLocked', 'lockedAt', 'lockedBy', 'lockReason'].map((field) => ({
    [field]: { $exists: true },
  })),
};

const OBSOLETE_INDEXES: Record<string, string[]> = {
  users: [
    'isActivePC_1',
    'homeTownId_1_isActivePC_1',
    'transferHistory.fromTownId_1',
    'transferHistory.toTownId_1',
    'transferHistory.transferredAt_-1',
  ],
  activities: [
    'isDeleted_1_endDate_1_report.fileId_1',
    'status_1',
    'isDeleted_1_status_1_startDate_1',
  ],
  activityreservationlinks: ['expiresAt_1'],
  attendances: ['isLocked_1'],
};

const REFERENCE_FIELDS: Record<string, string[]> = {
  users: ['homeTownId', 'registrationLinkId'],
  registrationlinks: ['homeTownId', 'createdBy'],
  refreshtokens: ['userId'],
  passwordresettokens: ['userId'],
};
const TEXT_REFERENCE = { $type: 'string', $regex: /^[a-f\d]{24}$/i };

const INDEX_NOT_FOUND = 27;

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
  const reservationLinks = connection.collection('activityreservationlinks');
  const references = Object.entries(REFERENCE_FIELDS).flatMap(
    ([name, fields]) =>
      fields.map((field) => ({
        collection: connection.collection(name),
        field,
      })),
  );
  let textReferencesFixed = 0;
  for (const { collection, field } of references) {
    textReferencesFixed += await collection.countDocuments({
      [field]: TEXT_REFERENCE,
    });
  }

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
    activityStatusesMoved: await activities.countDocuments(STORED_STATUS),
    reservationLinksCleaned: await reservationLinks.countDocuments(
      LEGACY_RESERVATION_LINKS,
    ),
    attendancesCleaned: await attendances.countDocuments(LEGACY_ATTENDANCES),
    textReferencesFixed,
    pushDevicesMoved: await movePushDevices(connection, { apply }),
    transfersMoved: await moveTransfers(connection, { apply }),
    credentialsMoved: await moveCredentials(connection, { apply }),
    reservationsMoved: await splitReservations(connection, { apply }),
    searchNamesAdded: await users.countDocuments(WITHOUT_SEARCH_NAME),
    integrationDatesFixed: await users.countDocuments(MONTH_YEAR_INTEGRATION),
  };
  if (!apply) return summary;

  await users.updateMany(MONTH_YEAR_INTEGRATION, [
    {
      $set: {
        integrationDate: {
          $concat: [
            { $substrBytes: ['$integrationDate', 3, 4] },
            '-',
            { $substrBytes: ['$integrationDate', 0, 2] },
            '-01',
          ],
        },
      },
    },
  ]);

  // Accents are removed in code: the database cannot do it.
  for await (const user of users.find(WITHOUT_SEARCH_NAME, {
    projection: { fullName: 1 },
  })) {
    await users.updateOne(
      { _id: user._id },
      { $set: { searchName: normalizeName(String(user.fullName ?? '')) } },
    );
  }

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

  await towns.updateMany(LEGACY_TOWNS, {
    $unset: {
      activePcCount: '',
      pcAppointmentLockId: '',
      pcAppointmentLockAt: '',
    },
  });

  await activities.updateMany(UNLISTED_REPORT, [
    {
      $set: {
        reports: {
          $concatArrays: [{ $ifNull: ['$reports', []] }, ['$report']],
        },
      },
    },
  ]);
  await activities.updateMany(LEGACY_ACTIVITIES, {
    $unset: { report: '', attendanceMutationId: '', attendanceMutationAt: '' },
  });
  // One pipeline update per activity, so the old value is never lost halfway.
  await activities.updateMany(STORED_STATUS, [
    {
      $set: {
        isCancelled: {
          $or: [
            { $eq: ['$isCancelled', true] },
            { $eq: ['$status', ActivityStatus.CANCELLED] },
          ],
        },
      },
    },
    { $unset: 'status' },
  ]);
  await reservationLinks.updateMany(LEGACY_RESERVATION_LINKS, {
    $unset: { expiresAt: '' },
  });

  await attendances.updateMany(LEGACY_ATTENDANCES, {
    $unset: { isLocked: '', lockedAt: '', lockedBy: '', lockReason: '' },
  });

  for (const { collection, field } of references) {
    await collection.updateMany({ [field]: TEXT_REFERENCE }, [
      { $set: { [field]: { $toObjectId: `$${field}` } } },
    ]);
  }

  const existing = (await connection.listCollections()).map(({ name }) => name);
  for (const [name, obsolete] of Object.entries(OBSOLETE_INDEXES)) {
    if (!existing.includes(name)) continue;
    const collection = connection.collection(name);
    for (const index of await collection.indexes()) {
      if (index.name && obsolete.includes(index.name)) {
        await collection.dropIndex(index.name).catch((error: unknown) => {
          // Another server starting at the same time already dropped it.
          if ((error as { code?: number }).code !== INDEX_NOT_FOUND)
            throw error;
        });
      }
    }
  }
  return summary;
}

/**
 * Runs on every start, before the server accepts requests; it changes nothing
 * once the data is clean. If it fails the server must not start: an account
 * revoked only through the old flag would be let back in.
 */
export async function normalizeSchemaOnStartup(
  connection: Connection,
): Promise<void> {
  const summary = await normalizeSchema(connection, { apply: true });
  const counts: number[] = Object.values(summary);
  if (counts.some((count) => count > 0)) {
    new Logger('NormalizeSchema').log(
      `Moved old data to the current schema: ${JSON.stringify(summary)}`,
    );
  }
}
