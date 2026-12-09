import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { SEED_E2E_USERS } from './data/e2e-users.data';
import { SeedModule } from './seed.module';
import { TownsSeeder } from './seeders/towns.seeder';
import { UsersSeeder } from './seeders/users.seeder';

/**
 * Seeds the deterministic fixture set used by the black-box E2E suite
 * (apps/e2e). By default it drops the whole database first so every run
 * starts clean; pass --keep to upsert without dropping.
 *
 * Safety: the target database name must contain "e2e" (e.g.
 * mongodb://127.0.0.1:27017/lrc-jrs-e2e) unless E2E_ALLOW_DB_RESET=true.
 */
function parseArgs(): { clean: boolean } {
  const args = process.argv.slice(2);
  return { clean: !args.includes('--keep') };
}

function assertSafeTargetDb(): void {
  const uri = process.env.MONGODB_URI ?? '';
  let dbName = '';
  try {
    dbName = new URL(uri).pathname.replace(/^\//, '');
  } catch {
    dbName = uri.split('/').pop() ?? '';
  }
  const allowed =
    /e2e/i.test(dbName) || process.env.E2E_ALLOW_DB_RESET === 'true';
  if (!allowed) {
    throw new Error(
      `Refusing to seed E2E fixtures into non-E2E database "${dbName}". ` +
        'Point MONGODB_URI at a dedicated *e2e* database or set E2E_ALLOW_DB_RESET=true.',
    );
  }
}

async function bootstrap() {
  const logger = new Logger('SeedE2ECLI');
  const { clean } = parseArgs();
  assertSafeTargetDb();

  try {
    const app = await NestFactory.createApplicationContext(SeedModule, {
      logger: ['error', 'warn', 'log'],
    });

    if (clean) {
      logger.log('🧹 Dropping E2E database for a clean fixture run...');
      const connection = app.get<Connection>(getConnectionToken());
      await connection.dropDatabase();
    }

    const townsSeeder = app.get(TownsSeeder);
    const usersSeeder = app.get(UsersSeeder);

    logger.log('📍 Seeding towns...');
    const townMap = await townsSeeder.seed({ clean: false });

    logger.log(`👥 Seeding ${SEED_E2E_USERS.length} E2E users...`);
    const summaries = await usersSeeder.seed(townMap, {
      clean: false,
      mode: 'dev',
      users: SEED_E2E_USERS,
    });

    console.table(
      summaries.map((u) => ({
        Name: u.fullName,
        Role: u.role,
        Town: u.townCode,
        Email: u.email,
        Password: u.password,
      })),
    );

    await app.close();
    process.exit(0);
  } catch (error) {
    logger.error('Failed to run E2E seed:', error);
    process.exit(1);
  }
}

bootstrap();
