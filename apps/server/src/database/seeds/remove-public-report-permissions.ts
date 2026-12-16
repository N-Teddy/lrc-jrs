import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../modules/media/media-storage.interface';
import { Activity, type ActivityDocument } from '../schemas';
import { runSeedCommand } from './run-seed-command';

runSeedCommand('RemovePublicReportPermissions', async (app, logger) => {
  const storage = app.get<DocumentStorageProvider>(DOCUMENT_STORAGE);
  if (!storage.isConfigured()) {
    throw new Error('Google Drive is not configured.');
  }

  const stored = await app
    .get<Model<ActivityDocument>>(getModelToken(Activity.name))
    .distinct('reports.fileId')
    .exec();
  const fileIds = stored.filter(Boolean).map(String);
  for (const fileId of fileIds) {
    await storage.removePublicPermissions(fileId);
  }
  logger.log(`Removed public permissions from ${fileIds.length} report files.`);
});
