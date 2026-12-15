import {
  type NotificationAction,
  type NotificationLevel,
  type NotificationResource,
  type NotificationTarget,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import { User, type UserDocument } from '../../database/schemas';
import { ChannelRegistryService } from './channel-registry.service';
import type {
  ChannelPayload,
  ChannelType,
  DeliveryTemplate,
} from './channels/channel.interface';
import { NotificationAudienceResolver } from './notification-audience.service';
import { PushDeviceService } from './push-device.service';

export interface DirectNotificationRecipient {
  recipientId?: string;
  phone?: string;
  email?: string;
  locale?: 'fr' | 'en';
}

export interface DispatchOptions {
  /** Which channels to fan-out to for this event. */
  channels: ChannelType[];
  level: NotificationLevel;
  action: NotificationAction;
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  resource?: NotificationResource;
  /**
   * Pre-rendered human-readable text for channels that cannot do i18n (WhatsApp, Email).
   * Listeners using those channels must supply this.
   */
  renderedBody?: string;
  deliveryTemplate?: DeliveryTemplate;
  /**
   * Provide when recipients are already known.
   * Mutually exclusive with `target`.
   */
  recipientIds?: string[];
  /**
   * Provide when recipients must be resolved from a targeting query.
   * Mutually exclusive with `recipientIds`.
   */
  target?: NotificationTarget;
  /** Direct destinations, including people who do not yet have an app account. */
  directRecipients?: DirectNotificationRecipient[];
  /**
   * Always stripped from the final recipient list unconditionally.
   * Pass the id of the user who triggered the action.
   */
  actorId?: string;
}

@Injectable()
export class NotificationDispatchService {
  private readonly logger = new Logger(NotificationDispatchService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly registry: ChannelRegistryService,
    private readonly audience: NotificationAudienceResolver,
    private readonly pushDevices: PushDeviceService,
  ) {}

  async send(options: DispatchOptions): Promise<void> {
    try {
      const recipients = await this.resolveRecipients(options);
      const pushTokens = options.channels.includes('push')
        ? await this.pushDevices.tokensByUser(recipients.map(({ _id }) => _id))
        : undefined;
      await Promise.allSettled([
        ...recipients.map((recipient) =>
          this.deliverToRecipient(
            recipient,
            options,
            pushTokens?.get(recipient._id.toString()),
          ),
        ),
        ...(options.directRecipients ?? []).map((recipient) =>
          this.deliverToDirectRecipient(recipient, options),
        ),
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Dispatch failed [${options.action}]: ${msg}`);
    }
  }

  private buildPayload(
    options: DispatchOptions,
    recipient: {
      recipientId?: string;
      recipientPhone?: string;
      recipientEmail?: string;
      recipientPushTokens?: string[];
      recipientLocale?: 'fr' | 'en';
    },
  ): ChannelPayload {
    return {
      ...recipient,
      titleKey: options.titleKey,
      titleParams: options.titleParams,
      bodyKey: options.bodyKey,
      bodyParams: options.bodyParams,
      renderedBody: options.renderedBody,
      deliveryTemplate: options.deliveryTemplate,
      level: options.level,
      action: options.action,
      resource: options.resource,
    };
  }

  private async deliverToRecipient(
    recipient: UserDocument,
    options: DispatchOptions,
    pushTokens: string[] = [],
  ): Promise<void> {
    await this.registry.deliverTo(
      options.channels,
      this.buildPayload(options, {
        recipientId: recipient.id ?? recipient._id.toString(),
        recipientPhone: recipient.phoneNumber,
        recipientEmail: recipient.email ?? undefined,
        recipientPushTokens: pushTokens,
        recipientLocale: (recipient.preferredLanguage as 'fr' | 'en') ?? 'fr',
      }),
    );
  }

  private async deliverToDirectRecipient(
    recipient: DirectNotificationRecipient,
    options: DispatchOptions,
  ): Promise<void> {
    await this.registry.deliverTo(
      options.channels,
      this.buildPayload(options, {
        recipientId: recipient.recipientId,
        recipientPhone: recipient.phone,
        recipientEmail: recipient.email,
        recipientLocale: recipient.locale ?? 'fr',
      }),
    );
  }

  private async resolveRecipients(
    options: DispatchOptions,
  ): Promise<UserDocument[]> {
    let candidates: UserDocument[];

    if (options.recipientIds && options.recipientIds.length > 0) {
      const validIds = this.audience.toObjectIds(options.recipientIds);
      candidates = await this.userModel
        .find({
          ...this.audience.baseAccessFilter(),
          _id: { $in: validIds },
        })
        .exec();
    } else if (options.target) {
      candidates = await this.audience.findByTarget(options.target);
    } else {
      return [];
    }

    // Strip actor unconditionally — no inline excludeUserIds needed in callers
    if (options.actorId) {
      candidates = candidates.filter(
        (u) => (u.id ?? u._id.toString()) !== options.actorId,
      );
    }

    return candidates;
  }
}
