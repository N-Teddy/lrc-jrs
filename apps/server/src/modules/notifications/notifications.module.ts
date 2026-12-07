import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigService } from '../../core/config/config.service';
import {
  Notification,
  NotificationSchema,
} from '../../database/schemas/notification.schema';
import { Town, TownSchema } from '../../database/schemas/town.schema';
import { User, UserSchema } from '../../database/schemas/user.schema';

// Channel infrastructure
import { ChannelRegistryService } from './channel-registry.service';
import { EMAIL_CHANNEL } from './channels/email/email.channel.interface';
import { NodemailerEmailChannel } from './channels/email/nodemailer.email.channel';
import { InAppChannel } from './channels/in-app/in-app.channel';
import { InAppGateway } from './channels/in-app/in-app.gateway';
import { ExpoPushChannel } from './channels/push/expo-push.channel';
import { JifiHubWhatsAppChannel } from './channels/whatsapp/jifihub.whatsapp.channel';
import { WHATSAPP_CHANNEL } from './channels/whatsapp/whatsapp.channel.interface';
// REST
import { NotificationInboxController } from './controllers/notification-inbox.controller';
import { PushTokenController } from './controllers/push-token.controller';
import { ActivityNotificationListener } from './listeners/activity.listener';
import { AttendanceNotificationListener } from './listeners/attendance.listener';
// Listeners
import { AuthNotificationListener } from './listeners/auth.listener';
import { IntakeNotificationListener } from './listeners/intake.listener';
import { ReminderNotificationListener } from './listeners/reminder.listener';
import { ReportNotificationListener } from './listeners/report.listener';
import { UserNotificationListener } from './listeners/user.listener';
// Core services
import { NotificationAudienceResolver } from './notification-audience.service';
import { NotificationDispatchService } from './notification-dispatch.service';
import { NotificationsService } from './notifications.service';
import { PushNotificationService } from './push-notification.service';
import { WhatsAppContactVerifierService } from './whatsapp-contact-verifier.service';

@Global()
@Module({
  imports: [
    EventEmitterModule.forRoot({ wildcard: false, maxListeners: 30 }),
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
    ]),
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (cfg: AppConfigService) => ({
        secret: cfg.jwt.secret,
        signOptions: {
          expiresIn: cfg.jwt.expiresIn as never,
        },
      }),
    }),
  ],
  controllers: [NotificationInboxController, PushTokenController],
  providers: [
    // Channel infrastructure — order matters: registry must be first
    ChannelRegistryService,
    InAppGateway,
    InAppChannel,
    ExpoPushChannel,
    PushNotificationService,
    { provide: WHATSAPP_CHANNEL, useClass: JifiHubWhatsAppChannel },
    { provide: EMAIL_CHANNEL, useClass: NodemailerEmailChannel },

    // Core
    NotificationAudienceResolver,
    NotificationDispatchService,
    WhatsAppContactVerifierService,
    NotificationsService,

    // Listeners
    AuthNotificationListener,
    UserNotificationListener,
    ActivityNotificationListener,
    AttendanceNotificationListener,
    ReportNotificationListener,
    IntakeNotificationListener,
    ReminderNotificationListener,
  ],
  exports: [
    NotificationDispatchService,
    WhatsAppContactVerifierService,
    NotificationsService,
    InAppGateway,
    WHATSAPP_CHANNEL,
    EMAIL_CHANNEL,
  ],
})
export class NotificationsModule {}
