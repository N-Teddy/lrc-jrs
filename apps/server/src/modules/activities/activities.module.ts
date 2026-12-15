import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Activity,
  ActivityReservation,
  ActivityReservationLink,
  ActivityReservationLinkSchema,
  ActivityReservationSchema,
  ActivitySchema,
  Attendance,
  AttendanceSchema,
  ReservationSettings,
  ReservationSettingsSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
  VaultFile,
  VaultFileSchema,
  VaultFolder,
  VaultFolderSchema,
} from '../../database/schemas';
import { UsersModule } from '../users/users.module';
import { ActivityCommandController } from './controllers/activity-command.controller';
import { ActivityQueryController } from './controllers/activity-query.controller';
import { ActivityReportsController } from './controllers/activity-reports.controller';
import { AttendanceController } from './controllers/attendance.controller';
import { DriveAdministrationController } from './controllers/drive-administration.controller';
import { ReservationController } from './controllers/reservation.controller';
import { ActivityHelper } from './helpers/activity.helper';
import { ActivityCommandService } from './services/activity-command.service';
import { ActivityLookup } from './services/activity-lookup.service';
import { ActivityQueryService } from './services/activity-query.service';
import { ActivityReportService } from './services/activity-report.service';
import { AttendanceService } from './services/attendance.service';
import { DriveAdministrationService } from './services/drive-administration.service';
import { DriveFolderOwnershipService } from './services/drive-folder-ownership.service';
import { ReservationService } from './services/reservation.service';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([
      { name: Activity.name, schema: ActivitySchema },
      { name: ActivityReservation.name, schema: ActivityReservationSchema },
      {
        name: ActivityReservationLink.name,
        schema: ActivityReservationLinkSchema,
      },
      { name: ReservationSettings.name, schema: ReservationSettingsSchema },
      { name: Attendance.name, schema: AttendanceSchema },
      { name: Town.name, schema: TownSchema },
      { name: User.name, schema: UserSchema },
      { name: VaultFile.name, schema: VaultFileSchema },
      { name: VaultFolder.name, schema: VaultFolderSchema },
    ]),
  ],
  controllers: [
    DriveAdministrationController,
    ActivityCommandController,
    ActivityQueryController,
    AttendanceController,
    ReservationController,
    ActivityReportsController,
  ],
  providers: [
    ActivityLookup,
    ActivityQueryService,
    ActivityCommandService,
    AttendanceService,
    ReservationService,
    ActivityReportService,
    DriveAdministrationService,
    DriveFolderOwnershipService,
    ActivityHelper,
  ],
})
export class ActivitiesModule {}
