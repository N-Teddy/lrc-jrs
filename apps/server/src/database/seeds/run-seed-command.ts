import { type INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SeedModule } from './seed.module';

/** Starts the app without its API, runs `task`, and exits with 1 on failure. */
export async function runSeedCommand(
  name: string,
  task: (app: INestApplicationContext, logger: Logger) => Promise<void>,
): Promise<never> {
  const logger = new Logger(name);
  let exitCode = 0;
  try {
    const app = await NestFactory.createApplicationContext(SeedModule, {
      logger: ['error', 'warn', 'log'],
      abortOnError: false,
    });
    try {
      await task(app, logger);
    } finally {
      await app.close();
    }
  } catch (error) {
    logger.error(
      'Command failed.',
      error instanceof Error ? error.stack : String(error),
    );
    exitCode = 1;
  }
  process.exit(exitCode);
}
