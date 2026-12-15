import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigModule } from '../../core/config/config.module';
import { MediaModule } from '../../modules/media/media.module';
import { CloudinaryImageStorage } from '../../modules/media/providers/cloudinary/cloudinary-image.storage';
import { GoogleDriveDocumentStorage } from '../../modules/media/providers/google-drive/google-drive-document.storage';
import { LocalImageStorage } from '../../modules/media/providers/local/local-image.storage';
import { MemoryDocumentStorage } from '../../modules/media/providers/memory/memory-document.storage';
import { NotificationsModule } from '../../modules/notifications/notifications.module';
import { TownsModule } from '../../modules/towns/towns.module';
import { UsersModule } from '../../modules/users/users.module';
import { SharedModule } from '../../shared/shared.module';
import { TokenModule } from '../../shared/token';
import { DatabaseModule } from '../database.module';
import {
  Activity,
  ActivitySchema,
  Attendance,
  AttendanceSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
} from '../schemas';
import { SeedService } from './seed.service';
import { ActivitiesSeeder } from './seeders/activities.seeder';
import { TownsSeeder } from './seeders/towns.seeder';
import { TransfersSeeder } from './seeders/transfers.seeder';
import { UsersSeeder } from './seeders/users.seeder';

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
    DatabaseModule,
    SharedModule,
    MediaModule.register({
      imageProvider,
      documentProvider,
    }),
    NotificationsModule,
    TownsModule,
    TokenModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: Town.name, schema: TownSchema },
      { name: User.name, schema: UserSchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: Attendance.name, schema: AttendanceSchema },
    ]),
  ],
  providers: [
    TownsSeeder,
    UsersSeeder,
    ActivitiesSeeder,
    TransfersSeeder,
    SeedService,
  ],
  exports: [TransfersSeeder, SeedService],
})
export class SeedModule {}
