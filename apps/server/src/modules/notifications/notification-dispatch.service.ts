import { type NotificationTarget, UserRole } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import type { AppMessage } from './channels/app-message.interface';
import { NodemailerEmailChannel } from './channels/email/nodemailer.email.channel';
import { InAppChannel } from './channels/in-app/in-app.channel';
import type {
  MessageContact,
  MessageTemplate,
} from './channels/message-template.interface';
import { ExpoPushChannel } from './channels/push/expo-push.channel';
import { JifiHubWhatsAppChannel } from './channels/whatsapp/jifihub.whatsapp.channel';
import { NotificationAudienceResolver } from './notification-audience.service';
import { PushDeviceService } from './push-device.service';

export interface AppNotice extends Omit<AppMessage, 'titleKey' | 'bodyKey'> {
  /** The texts are `notifications:<text>Title` and `notifications:<text>Body`. */
  text: string;
  /** Replaces `<text>Body` when the body has its own text. */
  bodyText?: string;
  /** Also show a banner on the phone. On unless set to false. */
  push?: boolean;
}

/** Sends notifications. A failure is logged and never reaches the caller. */
@Injectable()
export class NotificationDispatchService {
  private readonly logger = new Logger(NotificationDispatchService.name);

  constructor(
    private readonly audience: NotificationAudienceResolver,
    private readonly pushDevices: PushDeviceService,
    private readonly inApp: InAppChannel,
    private readonly push: ExpoPushChannel,
    private readonly whatsApp: JifiHubWhatsAppChannel,
    private readonly email: NodemailerEmailChannel,
  ) {}

  /** Tells one person, whoever caused it. */
  toPerson(userId: string, notice: AppNotice): Promise<void> {
    return this.toGroup({ userIds: [userId] }, notice);
  }

  /** Tells the APs and the PCs of these towns, except the person who acted. */
  toLeaders(
    about: { townId?: string; townIds?: string[]; actorId?: string },
    notice: AppNotice,
  ): Promise<void> {
    const { townId, townIds, actorId } = about;
    return this.toGroup(
      { townId, townIds, roles: [UserRole.AP, UserRole.PC] },
      notice,
      actorId,
    );
  }

  /** Tells everyone in the target who has app access, except the actor. */
  async toGroup(
    target: NotificationTarget,
    notice: AppNotice,
    actorId?: string,
  ): Promise<void> {
    const { text, bodyText, push = true, ...rest } = notice;
    const message: AppMessage = {
      ...rest,
      titleKey: `notifications:${text}Title`,
      bodyKey: `notifications:${bodyText ?? `${text}Body`}`,
    };

    await this.settle(message.action, async () => {
      const recipients = (await this.audience.findByTarget(target)).filter(
        (user) => user.id !== actorId,
      );
      const tokens = push
        ? await this.pushDevices.tokensByUser(recipients.map(({ _id }) => _id))
        : undefined;
      return recipients.flatMap((user) => [
        this.inApp.deliver(user.id, message),
        this.push.deliver(
          tokens?.get(user.id) ?? [],
          message,
          user.preferredLanguage,
        ),
      ]);
    });
  }

  /** Writes to someone by WhatsApp and email, wherever they can be reached. */
  async toContact(
    { phoneNumber, email, locale }: MessageContact,
    template: MessageTemplate,
  ): Promise<void> {
    await this.settle(template.type, async () => [
      ...(phoneNumber
        ? [this.whatsApp.sendTemplate(phoneNumber, template, locale)]
        : []),
      ...(email ? [this.email.sendTemplate(email, template, locale)] : []),
    ]);
  }

  /** One failed delivery never stops the others. */
  private async settle(
    name: string,
    deliveries: () => Promise<Promise<unknown>[]>,
  ): Promise<void> {
    try {
      for (const result of await Promise.allSettled(await deliveries())) {
        if (result.status === 'rejected') {
          this.logger.warn(`Delivery failed [${name}]: ${result.reason}`);
        }
      }
    } catch (error: unknown) {
      this.logger.warn(`Dispatch failed [${name}]: ${error}`);
    }
  }
}
