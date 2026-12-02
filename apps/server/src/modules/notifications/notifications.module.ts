import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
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
import { ActivityNotificationListener } from './listeners/activity.listener';
import { AttendanceNotificationListener } from './listeners/attendance.listener';
// Listeners
import { AuthNotificationListener } from './listeners/auth.listener';
import { IntakeNotificationListener } from './listeners/intake.listener';
import { ReminderNotificationListener } from './listeners/reminder.listener';
import { ReportNotificationListener } from './listeners/report.listener';
import { UserNotificationListener } from './listeners/user.listener';
// Core services
import { NotificationDispatchService } from './notification-dispatch.service';
// REST
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PushNotificationService } from './push-notification.service';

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
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret:
          config.get<string>('jwt.secret') ||
          config.get<string>('JWT_SECRET') ||
          'default_secret',
        signOptions: {
          expiresIn: (config.get<string>('jwt.expiresIn') ||
            config.get<string>('JWT_EXPIRATION') ||
            '7d') as never,
        },
      }),
    }),
    ConfigModule,
  ],
  controllers: [NotificationsController],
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
    NotificationDispatchService,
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
    NotificationsService,
    InAppGateway,
    WHATSAPP_CHANNEL,
    EMAIL_CHANNEL,
  ],
})
export class NotificationsModule {}
