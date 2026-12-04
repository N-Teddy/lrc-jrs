import {
  type NotificationAction,
  type NotificationLevel,
  type NotificationResource,
  type NotificationTarget,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../database/schemas';
import { ChannelRegistryService } from './channel-registry.service';
import type {
  ChannelPayload,
  ChannelType,
  DeliveryTemplate,
} from './channels/channel.interface';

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
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly registry: ChannelRegistryService,
  ) {}

  async send(options: DispatchOptions): Promise<void> {
    try {
      const recipients = await this.resolveRecipients(options);
      await Promise.allSettled([
        ...recipients.map((recipient) =>
          this.deliverToRecipient(recipient, options),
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

  private async deliverToRecipient(
    recipient: UserDocument,
    options: DispatchOptions,
  ): Promise<void> {
    const recipientId = recipient.id ?? recipient._id.toString();

    const payload: ChannelPayload = {
      recipientId,
      recipientPhone: recipient.phoneNumber,
      recipientEmail: recipient.email ?? undefined,
      recipientPushTokens: recipient.pushTokens?.map((pt) => pt.token) ?? [],
      recipientLocale: (recipient.preferredLanguage as 'fr' | 'en') ?? 'fr',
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

    await this.registry.deliverTo(options.channels, payload);
  }

  private async deliverToDirectRecipient(
    recipient: DirectNotificationRecipient,
    options: DispatchOptions,
  ): Promise<void> {
    await this.registry.deliverTo(options.channels, {
      recipientId: recipient.recipientId,
      recipientPhone: recipient.phone,
      recipientEmail: recipient.email,
      recipientLocale: recipient.locale ?? 'fr',
      titleKey: options.titleKey,
      titleParams: options.titleParams,
      bodyKey: options.bodyKey,
      bodyParams: options.bodyParams,
      renderedBody: options.renderedBody,
      deliveryTemplate: options.deliveryTemplate,
      level: options.level,
      action: options.action,
      resource: options.resource,
    });
  }

  private async resolveRecipients(
    options: DispatchOptions,
  ): Promise<UserDocument[]> {
    const baseQuery: QueryFilter<UserDocument> = {
      'account.hasAppAccess': true,
      'account.isAccessRevoked': { $ne: true },
      'account.status': { $ne: AccountStatus.REVOKED },
    };

    let candidates: UserDocument[];

    if (options.recipientIds && options.recipientIds.length > 0) {
      const validIds = options.recipientIds
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

      candidates = await this.userModel
        .find({ ...baseQuery, _id: { $in: validIds } })
        .exec();
    } else if (options.target) {
      candidates = await this.resolveFromTarget(options.target, baseQuery);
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

  private async resolveFromTarget(
    target: NotificationTarget,
    baseQuery: QueryFilter<UserDocument>,
  ): Promise<UserDocument[]> {
    const query: QueryFilter<UserDocument> = { ...baseQuery };

    if (target.roles?.length) {
      query.role = { $in: target.roles };
    }

    const townObjectIds = await this.resolveTownObjectIds(target);

    if (townObjectIds.length > 0) {
      // AP role oversees all towns — include APs even when filtering by town
      if (target.roles?.includes(UserRole.AP)) {
        query.$or = [
          { homeTownId: { $in: townObjectIds } },
          { role: UserRole.AP },
        ];
      } else {
        query.homeTownId = { $in: townObjectIds };
      }
    }

    return this.userModel.find(query).exec();
  }

  private async resolveTownObjectIds(
    target: NotificationTarget,
  ): Promise<Types.ObjectId[]> {
    const rawIds = [
      ...(target.townId ? [target.townId] : []),
      ...(target.townIds ?? []),
    ];

    const result: Types.ObjectId[] = [];

    for (const raw of rawIds) {
      const tid = String(raw).trim();
      if (Types.ObjectId.isValid(tid) && tid.length === 24) {
        result.push(new Types.ObjectId(tid));
      } else {
        // Resolve by town code (e.g. "DLA")
        const found = await this.townModel.findOne({
          code: new RegExp(`^${tid}$`, 'i'),
        });
        if (found) result.push(found._id as Types.ObjectId);
      }
    }

    return result;
  }
}
