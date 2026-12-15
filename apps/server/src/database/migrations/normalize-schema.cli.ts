import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { AppConfigModule } from '../../core/config/config.module';
import { DatabaseModule } from '../database.module';
import { normalizeSchema } from './normalize-schema';

@Module({ imports: [AppConfigModule, DatabaseModule] })
class NormalizeSchemaModule {}

/** Reports what would change; pass --apply to write it. */
async function run(): Promise<void> {
  const logger = new Logger('NormalizeSchema');
  const apply = process.argv.includes('--apply');
  const app = await NestFactory.createApplicationContext(
    NormalizeSchemaModule,
    { logger: ['error', 'warn', 'log'], abortOnError: false },
  );
  try {
    const connection = app.get<Connection>(getConnectionToken());
    logger.log(
      `${apply ? 'Updating' : 'Dry run on'} database "${connection.name}"`,
    );
    console.table(await normalizeSchema(connection, { apply }));
    if (!apply) logger.log('Nothing was changed. Pass --apply to write.');
  } finally {
    await app.close();
  }
}

run().catch((error: unknown) => {
  new Logger('NormalizeSchema').error(
    'Schema normalization failed.',
    error instanceof Error ? error.stack : String(error),
  );
  process.exitCode = 1;
});
