import type { Connection } from 'mongoose';
import { Types } from 'mongoose';
import { withFolderTowns } from '../../modules/activities/services/drive-folder-ownership.service';
import type { DocumentStorageProvider } from '../../modules/media/media-storage.interface';

export interface BackfillVaultFilesSummary {
  /** Files that no activity report and no vault record owned. */
  orphans: number;
  /** Orphans given the town of their folder. */
  recorded: number;
  /** Orphans in a folder no town owns: still for an AP only. */
  withoutTown: number;
}

/**
 * Files uploaded from the Drive page before vault records existed have no
 * owner, so nobody but an AP can open or delete them. This records the town of
 * their folder as their owner. Running it twice changes nothing.
 */
export async function backfillVaultFiles(
  connection: Connection,
  storage: DocumentStorageProvider,
  { apply }: { apply: boolean },
): Promise<BackfillVaultFilesSummary> {
  const activities = connection.collection('activities');
  const vaultFiles = connection.collection('vaultfiles');
  const vaultFolders = connection.collection<{
    folderId: string;
    townId: Types.ObjectId;
  }>('vaultfolders');

  const files = await storage.listFiles();
  const reportIds = new Set(
    (await activities.distinct('reports.fileId')).map(String),
  );
  const recordedIds = new Set(
    (await vaultFiles.distinct('fileId')).map(String),
  );
  const folders = withFolderTowns(
    await storage.listFolders(),
    await vaultFolders.find().toArray(),
  );
  const townOf = new Map(folders.map(({ id, townId }) => [id, townId]));

  const summary: BackfillVaultFilesSummary = {
    orphans: 0,
    recorded: 0,
    withoutTown: 0,
  };
  for (const file of files) {
    if (reportIds.has(file.fileId) || recordedIds.has(file.fileId)) continue;
    summary.orphans += 1;
    const townId = file.folderId ? townOf.get(file.folderId) : undefined;
    if (!townId) {
      summary.withoutTown += 1;
      continue;
    }
    summary.recorded += 1;
    if (!apply) continue;
    const at = file.uploadedAt ? new Date(file.uploadedAt) : new Date();
    await vaultFiles.updateOne(
      { fileId: file.fileId },
      {
        $setOnInsert: {
          fileId: file.fileId,
          filename: file.filename,
          mimeType: file.mimeType ?? 'application/octet-stream',
          fileSize: file.fileSize,
          folderId: file.folderId,
          townId: new Types.ObjectId(townId),
          createdAt: at,
          updatedAt: at,
        },
      },
      { upsert: true },
    );
  }
  return summary;
}
