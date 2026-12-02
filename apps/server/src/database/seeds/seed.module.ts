import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigModule } from '../../config/config.module';
import { DatabaseModule } from '../../core/database/database.module';
import { NotificationsModule } from '../../modules/notifications/notifications.module';
import { TownsModule } from '../../modules/towns/towns.module';
import { UsersModule } from '../../modules/users/users.module';
import { ServicesModule } from '../../services/services.module';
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

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    ServicesModule,
    NotificationsModule,
    TownsModule,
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
