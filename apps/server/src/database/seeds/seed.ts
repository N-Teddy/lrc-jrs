import { runSeedCommand } from './run-seed-command';
import { SeedService } from './seed.service';

/** Usage: seed [--clean] [--mode=prod --confirm-production-seed] */
const args = process.argv.slice(2);
const mode =
  args
    .find((arg) => arg.startsWith('--mode='))
    ?.split('=')[1]
    .toLowerCase() ?? 'dev';
const clean = args.includes('--clean') || args.includes('--fresh');

/** Checked before connecting. Production gets one privileged account, once. */
function refusal(): string | undefined {
  if (mode !== 'dev' && mode !== 'prod') {
    return `Unknown mode "${mode}". Use dev or prod.`;
  }
  if (
    mode === 'prod' &&
    (clean || !args.includes('--confirm-production-seed'))
  ) {
    return 'Refusing production seed. Pass --confirm-production-seed to provision the initial coordinator, and never --clean.';
  }
}

const refused = refusal();
if (refused) {
  console.error(refused);
  process.exitCode = 1;
} else {
  runSeedCommand('SeedCLI', (app) =>
    app.get(SeedService).run({ production: mode === 'prod', clean }),
  );
}
