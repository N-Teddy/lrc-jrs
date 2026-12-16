import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../modules/media/media-storage.interface';
import { Activity, type ActivityDocument } from '../schemas';
import { SeedModule } from './seed.module';

async function removePublicReportPermissions(): Promise<void> {
  const logger = new Logger('RemovePublicReportPermissions');
  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const activities = app.get<Model<ActivityDocument>>(
      getModelToken(Activity.name),
    );
    const storage = app.get<DocumentStorageProvider>(DOCUMENT_STORAGE);
    if (!storage.isConfigured()) {
      throw new Error('Google Drive is not configured.');
    }

    const records = await activities
      .find({ 'reports.0': { $exists: true } })
      .select('reports.fileId')
      .lean()
      .exec();
    const fileIds = new Set<string>();
    for (const record of records) {
      for (const report of record.reports ?? []) {
        if (report.fileId) fileIds.add(report.fileId);
      }
    }

    let processed = 0;
    for (const fileId of fileIds) {
      await storage.removePublicPermissions(fileId);
      processed++;
    }
    logger.log(`Removed public permissions from ${processed} report files.`);
  } finally {
    await app.close();
  }
}

removePublicReportPermissions().catch((error: unknown) => {
  const logger = new Logger('RemovePublicReportPermissions');
  logger.error(
    'Failed to remove public report permissions.',
    error instanceof Error ? error.stack : String(error),
  );
  process.exitCode = 1;
});
