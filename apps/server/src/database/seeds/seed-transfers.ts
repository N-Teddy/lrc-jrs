import { runSeedCommand } from './run-seed-command';
import { printTransfers, TransfersSeeder } from './seeders/transfers.seeder';

/** Usage: seed:transfers [--clean | --reset] [--count=13] */
const args = process.argv.slice(2);
const clean = args.includes('--clean') || args.includes('--reset');
const count = Number.parseInt(
  args.find((arg) => arg.startsWith('--count='))?.split('=')[1] ?? '',
  10,
);

runSeedCommand('SeedTransfersCLI', async (app, logger) => {
  const summaries = await app.get(TransfersSeeder).seed(undefined, {
    clean,
    targetCount: count > 0 ? count : undefined,
  });
  logger.log(`Transferred ${summaries.length} members.`);
  printTransfers(summaries);
});
