import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../modules/media/media-storage.interface';
import { backfillVaultFiles } from '../migrations/backfill-vault-files';
import { runSeedCommand } from './run-seed-command';

/** Reports what would change; pass --apply to write it. */
runSeedCommand('BackfillVaultFiles', async (app, logger) => {
  const storage = app.get<DocumentStorageProvider>(DOCUMENT_STORAGE);
  if (!storage.isConfigured()) {
    throw new Error('Google Drive is not configured.');
  }
  const apply = process.argv.includes('--apply');
  const summary = await backfillVaultFiles(
    app.get<Connection>(getConnectionToken()),
    storage,
    { apply },
  );
  console.table(summary);
  if (!apply) logger.log('Nothing was changed. Pass --apply to write.');
});
