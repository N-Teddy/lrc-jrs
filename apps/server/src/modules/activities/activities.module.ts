import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Activity,
  ActivityReminderTemplate,
  ActivityReminderTemplateSchema,
  ActivitySchema,
  Attendance,
  AttendanceSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { ActivityCommandController } from './controllers/activity-command.controller';
import { ActivityQueryController } from './controllers/activity-query.controller';
import { ActivityReportsController } from './controllers/activity-reports.controller';
import { AttendanceController } from './controllers/attendance.controller';
import { DriveAdministrationController } from './controllers/drive-administration.controller';
import { ActivityHelper } from './helpers/activity.helper';
import { ActivityCommandService } from './services/activity-command.service';
import { ActivityQueryService } from './services/activity-query.service';
import { ActivityReminderService } from './services/activity-reminder.service';
import { ActivityReportService } from './services/activity-report.service';
import { AttendanceService } from './services/attendance.service';
import { DriveAdministrationService } from './services/drive-administration.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Activity.name, schema: ActivitySchema },
      {
        name: ActivityReminderTemplate.name,
        schema: ActivityReminderTemplateSchema,
      },
      { name: Attendance.name, schema: AttendanceSchema },
      { name: Town.name, schema: TownSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [
    DriveAdministrationController,
    ActivityCommandController,
    ActivityQueryController,
    AttendanceController,
    ActivityReportsController,
  ],
  providers: [
    ActivityQueryService,
    ActivityCommandService,
    AttendanceService,
    ActivityReportService,
    ActivityReminderService,
    DriveAdministrationService,
    ActivityHelper,
  ],
  exports: [
    ActivityQueryService,
    ActivityCommandService,
    AttendanceService,
    ActivityReportService,
    ActivityReminderService,
    DriveAdministrationService,
  ],
})
export class ActivitiesModule {}
