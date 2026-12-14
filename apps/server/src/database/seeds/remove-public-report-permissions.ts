import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { DriveFileService } from '../../modules/media/providers/google-drive/drive-file.service';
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
    const driveFiles = app.get(DriveFileService);
    if (!driveFiles.isConfigured()) {
      throw new Error('Google Drive is not configured.');
    }

    const records = await activities
      .find({
        $or: [
          { 'reports.0': { $exists: true } },
          { 'report.fileId': { $exists: true } },
        ],
      })
      .select('reports.fileId report.fileId')
      .lean()
      .exec();
    const fileIds = new Set<string>();
    for (const record of records) {
      for (const report of record.reports ?? []) {
        if (report.fileId) fileIds.add(report.fileId);
      }
      if (record.report?.fileId) fileIds.add(record.report.fileId);
    }

    let processed = 0;
    for (const fileId of fileIds) {
      await driveFiles.removePublicPermissions(fileId);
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
