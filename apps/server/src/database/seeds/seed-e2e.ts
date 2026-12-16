import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { SEED_E2E_USERS } from './data/e2e-users.data';
import { runSeedCommand } from './run-seed-command';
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

assertSafeTargetDb();

runSeedCommand('SeedE2ECLI', async (app, logger) => {
  if (!process.argv.includes('--keep')) {
    logger.log('Dropping the E2E database for a clean run...');
    await app.get<Connection>(getConnectionToken()).dropDatabase();
  }
  const towns = await app.get(TownsSeeder).seed();
  const users = await app
    .get(UsersSeeder)
    .seed(towns, { users: SEED_E2E_USERS });
  logger.log(`Seeded ${users.length} E2E users with app access.`);
});
