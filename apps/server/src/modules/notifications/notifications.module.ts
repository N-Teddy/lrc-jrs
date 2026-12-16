import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigService } from '../../core/config/config.service';
import {
  Notification,
  NotificationSchema,
} from '../../database/schemas/notification.schema';
import {
  PushDevice,
  PushDeviceSchema,
} from '../../database/schemas/push-device.schema';
import { Town, TownSchema } from '../../database/schemas/town.schema';
import { User, UserSchema } from '../../database/schemas/user.schema';

// Channels
import { NodemailerEmailChannel } from './channels/email/nodemailer.email.channel';
import { InAppChannel } from './channels/in-app/in-app.channel';
import { InAppGateway } from './channels/in-app/in-app.gateway';
import { ExpoPushChannel } from './channels/push/expo-push.channel';
import { JifiHubWhatsAppChannel } from './channels/whatsapp/jifihub.whatsapp.channel';
// REST
import { NotificationInboxController } from './controllers/notification-inbox.controller';
import { PushTokenController } from './controllers/push-token.controller';
import { ActivityNotificationListener } from './listeners/activity.listener';
import { AttendanceNotificationListener } from './listeners/attendance.listener';
// Listeners
import { AuthNotificationListener } from './listeners/auth.listener';
import { IntakeNotificationListener } from './listeners/intake.listener';
import { ReportNotificationListener } from './listeners/report.listener';
import { UserNotificationListener } from './listeners/user.listener';
// Core services
import { NotificationAudienceResolver } from './notification-audience.service';
import { NotificationDispatchService } from './notification-dispatch.service';
import { NotificationsService } from './notifications.service';
import { PushDeviceService } from './push-device.service';

@Global()
@Module({
  imports: [
    EventEmitterModule.forRoot({ wildcard: false, maxListeners: 30 }),
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: PushDevice.name, schema: PushDeviceSchema },
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
    ]),
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (cfg: AppConfigService) => ({
        secret: cfg.jwt.secret,
        signOptions: {
          expiresIn: cfg.jwt.expiresIn as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [NotificationInboxController, PushTokenController],
  providers: [
    // Channels
    InAppGateway,
    InAppChannel,
    ExpoPushChannel,
    PushDeviceService,
    JifiHubWhatsAppChannel,
    NodemailerEmailChannel,

    // Core
    NotificationAudienceResolver,
    NotificationDispatchService,
    NotificationsService,

    // Listeners
    AuthNotificationListener,
    UserNotificationListener,
    ActivityNotificationListener,
    AttendanceNotificationListener,
    ReportNotificationListener,
    IntakeNotificationListener,
  ],
  exports: [
    NotificationsService,
    PushDeviceService,
    InAppGateway,
    JifiHubWhatsAppChannel,
    NodemailerEmailChannel,
  ],
})
export class NotificationsModule {}
