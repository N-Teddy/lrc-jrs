import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AccessControlModule } from './core/access/access-control.module';
import { AppConfigModule } from './core/config/config.module';
import { AllExceptionsFilter } from './core/filters/all-exceptions.filter';
import { HttpExceptionFilter } from './core/filters/http-exception.filter';
import { JwtAuthGuard } from './core/guards/jwt-auth.guard';
import { PublicAuthRateLimitGuard } from './core/guards/public-auth-rate-limit.guard';
import { RolesGuard } from './core/guards/roles.guard';
import { LoggingInterceptor } from './core/interceptors/logging.interceptor';
import { TransformResponseInterceptor } from './core/interceptors/transform-response.interceptor';
import { DatabaseModule } from './database/database.module';
import { ActivitiesModule } from './modules/activities/activities.module';
import { AuthModule } from './modules/auth/auth.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HealthModule } from './modules/health/health.module';
import { MediaModule } from './modules/media/media.module';
import { CloudinaryImageStorage } from './modules/media/providers/cloudinary/cloudinary-image.storage';
import { GoogleDriveDocumentStorage } from './modules/media/providers/google-drive/google-drive-document.storage';
import { LocalImageStorage } from './modules/media/providers/local/local-image.storage';
import { MemoryDocumentStorage } from './modules/media/providers/memory/memory-document.storage';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RegistrationLinksModule } from './modules/registration-links/registration-links.module';
import { RetentionModule } from './modules/retention/retention.module';
import { SearchModule } from './modules/search/search.module';
import { TownsModule } from './modules/towns/towns.module';
import { UsersModule } from './modules/users/users.module';
import { SharedModule } from './shared/shared.module';

const imageProvider =
  process.env.NODE_ENV === 'development'
    ? LocalImageStorage
    : CloudinaryImageStorage;

const documentProvider =
  process.env.MEDIA_DOCUMENT_PROVIDER === 'memory'
    ? MemoryDocumentStorage
    : GoogleDriveDocumentStorage;

@Module({
  imports: [
    AppConfigModule,
    AccessControlModule,
    ScheduleModule.forRoot(),
    DatabaseModule,
    MediaModule.register({
      imageProvider,
      documentProvider,
    }),
    SharedModule,
    TownsModule,
    UsersModule,
    ActivitiesModule,
    DashboardModule,
    AuthModule,
    RegistrationLinksModule,
    RetentionModule,
    SearchModule,
    NotificationsModule,
    HealthModule,
  ],
  controllers: [],
  providers: [
    // Global Exception Filters
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // Global Interceptors
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
    // Global Guards
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PublicAuthRateLimitGuard,
    },
  ],
})
export class AppModule {}
