import { ErrorCode } from '@jrs/shared';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import type { NextFunction, Request, Response } from 'express';
import type { Connection } from 'mongoose';
import { AppModule } from './app.module';
import { AppConfigService } from './core/config/config.service';
import { setupSwagger } from './core/config/swagger.config';
import { resolveUploadDir } from './core/config/upload-dir';
import { ForbiddenAppException } from './core/exceptions/app.exception';
import { securityHeadersMiddleware } from './core/middleware/security-headers.middleware';
import { SentryService } from './core/sentry/sentry.service';
import { assertTransactionsSupported } from './database/assert-transactions';
import { normalizeSchemaOnStartup } from './database/migrations/normalize-schema';

async function bootstrap() {
  // Initialize Sentry error tracking as early as possible
  SentryService.init();

  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const connection = app.get<Connection>(getConnectionToken());
  await assertTransactionsSupported(connection);
  await normalizeSchemaOnStartup(connection);

  // Disable X-Powered-By header and backend fingerprinting
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    next();
  });

  // Ensure Sentry is active once ConfigModule has populated process.env
  SentryService.init();

  const configService = app.get(AppConfigService);

  // Serve the folder images are saved to (UPLOAD_DIR), not a fixed one.
  app.useStaticAssets(resolveUploadDir(configService.media), {
    prefix: '/uploads/',
  });

  // Apply response compression for high performance / low bandwidth
  app.use(
    compression({
      level: 6,
      threshold: 1024,
    }),
  );

  const port = configService.app.port;
  const apiPrefix = configService.app.apiPrefix;
  app.set('trust proxy', configService.app.trustProxyHops);

  // Enable CORS for mobile and desktop clients
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || configService.app.corsAllowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new ForbiddenAppException(ErrorCode.FORBIDDEN));
      }
    },
    methods: 'GET,HEAD,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Set global API prefix (exclude root and health for probes, and the page emails link to)
  app.setGlobalPrefix(apiPrefix, {
    exclude: ['/', 'api', 'health', 'open-app'],
  });

  // Global strict DTO Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // OpenAPI Swagger Documentation at /api/docs
  if (configService.app.nodeEnv !== 'production') setupSwagger(app);

  await app.listen(port);
  logger.log(`Server running on: http://localhost:${port}/${apiPrefix}`);
  if (configService.app.nodeEnv !== 'production') {
    logger.log(`Swagger doc available at: http://localhost:${port}/api/docs`);
  }
}

bootstrap();
