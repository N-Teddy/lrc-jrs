# Notification System Redesign

## Table of Contents

1. [Why This Change](#1-why-this-change)
2. [Core Principles](#2-core-principles)
3. [Directory Structure](#3-directory-structure)
4. [Layer-by-Layer Architecture](#4-layer-by-layer-architecture)
   - [4.1 Channel Interface & Injection Tokens](#41-channel-interface--injection-tokens)
   - [4.2 WhatsApp Channel](#42-whatsapp-channel)
   - [4.3 Email Channel](#43-email-channel)
   - [4.4 In-App Channel & Gateway](#44-in-app-channel--gateway)
   - [4.5 Expo Push Channel](#45-expo-push-channel)
   - [4.6 Channel Registry](#46-channel-registry)
   - [4.7 Event Definitions](#47-event-definitions)
   - [4.8 Notification Dispatch Service](#48-notification-dispatch-service)
   - [4.9 Listeners](#49-listeners)
   - [4.10 Module Registration](#410-module-registration)
5. [How Domain Services Change](#5-how-domain-services-change)
6. [Auth Exception — Transactional Messages](#6-auth-exception--transactional-messages)
7. [What Stays the Same](#7-what-stays-the-same)
8. [Migration Steps](#8-migration-steps)

---

## 1. Why This Change

The current system has these problems:

- **Notification logic is scattered.** Every domain service (`auth.service.ts`, `users.service.ts`, `activities.service.ts`, etc.) contains 20–40 lines of `createNotification()` call inline, with recipient targeting, i18n keys, and channel flags embedded. Changing who receives a notification means digging through the domain service.

- **Channels are not isolated.** `EmailService` and `WhatsAppService` are concrete classes injected directly into whichever service needs them. Adding a second WhatsApp provider requires finding every injection site.

- **Self-notification happens.** The actor who performed the action sometimes receives a copy of the notification about their own action. Only the other users need to be informed. The actor already received an HTTP response confirming the action succeeded.

- **Notifications are vague.** Bodies like `"Member updated"` tell the recipient nothing without navigating to the entity to find out what actually changed.

---

## 2. Core Principles

| Principle | What it means |
|---|---|
| **Domain services emit, nothing else** | A service does its work, fires a typed event, and stops. Zero knowledge of channels, recipients, or message keys. |
| **Listeners own all notification logic** | Recipient targeting, i18n keys, channel selection, actor exclusion live in one place per domain. |
| **Channels are plug-ins** | Each channel type has an injection token. Swapping providers = one `useClass` change in the module. |
| **No actor self-notification** | `actorId` is in every event payload. The dispatch service strips the actor from recipients unconditionally. |
| **Actionable content** | Events carry enough data (changed field names, old/new values, actor name) to construct a precise notification body. |

---

## 3. Directory Structure

```
apps/server/src/modules/notifications/
│
├── notifications.module.ts
│
├── channels/
│   ├── channel.interface.ts              ← shared INotificationChannel + ChannelPayload
│   │
│   ├── in-app/
│   │   ├── in-app.channel.ts             ← persists to MongoDB, emits via gateway
│   │   └── in-app.gateway.ts             ← Socket.io gateway (renamed from notifications.gateway.ts)
│   │
│   ├── push/
│   │   └── expo-push.channel.ts          ← Expo push API
│   │
│   ├── whatsapp/
│   │   ├── whatsapp.channel.interface.ts ← IWhatsAppChannel + WHATSAPP_CHANNEL token
│   │   ├── jifihub.whatsapp.channel.ts   ← current JiFi Hub provider
│   │   └── twilio.whatsapp.channel.ts    ← (future provider, same interface)
│   │
│   └── email/
│       ├── email.channel.interface.ts    ← IEmailChannel + EMAIL_CHANNEL token
│       └── nodemailer.email.channel.ts   ← current nodemailer provider
│
├── channel-registry.service.ts           ← holds active channel map, provides fan-out
│
├── events/
│   ├── app.events.ts                     ← AppEvent constant map + AppEventName type
│   ├── auth.events.ts
│   ├── user.events.ts
│   ├── activity.events.ts
│   ├── attendance.events.ts
│   ├── report.events.ts
│   ├── intake.events.ts
│   └── system.events.ts
│
├── listeners/
│   ├── auth.listener.ts
│   ├── user.listener.ts
│   ├── activity.listener.ts
│   ├── attendance.listener.ts
│   ├── report.listener.ts
│   ├── intake.listener.ts
│   └── system.listener.ts
│
├── notification-dispatch.service.ts      ← recipient resolution, insertMany, channel fan-out
├── notifications.controller.ts           ← REST endpoints (unchanged)
└── notifications.service.ts              ← user-facing reads (unchanged: getUserNotifications, markAsRead, etc.)
```

`apps/server/src/services/` retains only `DriveService`, `MediaService`, and their module. `EmailService`, `WhatsAppService`, `NotificationService`, and `NotificationStrategy` are removed from there.

---

## 4. Layer-by-Layer Architecture

### 4.1 Channel Interface & Injection Tokens

The `INotificationChannel` interface is the only contract the registry and dispatch service ever reference. Concrete implementations are never imported outside their own channel folder.

```typescript
// channels/channel.interface.ts

import type {
  NotificationAction,
  NotificationLevel,
  NotificationResource,
} from '@jrs/shared';

export type ChannelType = 'in-app' | 'push' | 'whatsapp' | 'email';

/**
 * Everything a channel needs to deliver one notification to one recipient.
 * Channels consume only the fields relevant to them.
 */
export interface ChannelPayload {
  recipientId: string;
  recipientPhone?: string;
  recipientEmail?: string;
  recipientPushTokens?: string[];
  recipientLocale?: 'fr' | 'en';
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  /**
   * Pre-rendered human-readable text for channels that cannot do i18n
   * client-side (WhatsApp, Email). Rendered by the listener before dispatch.
   */
  renderedBody?: string;
  level: NotificationLevel;
  action: NotificationAction;
  resource?: NotificationResource;
}

export interface INotificationChannel {
  readonly type: ChannelType;
  deliver(payload: ChannelPayload): Promise<boolean>;
}
```

---

### 4.2 WhatsApp Channel

The interface and injection token live together. The concrete implementation is behind the token — callers never import it directly.

```typescript
// channels/whatsapp/whatsapp.channel.interface.ts

import type { INotificationChannel } from '../channel.interface';

export interface IWhatsAppChannel extends INotificationChannel {
  readonly type: 'whatsapp';
  sendText(to: string, text: string): Promise<boolean>;
  checkContact(phoneNumber: string): Promise<boolean>;
  /** Typed helper used by AuthService and UsersService for credential delivery */
  sendPasswordResetOtp(
    to: string,
    data: { fullName: string; code: string; expiresInMinutes: number },
  ): Promise<boolean>;
  sendTemporaryPassword(
    to: string,
    data: { fullName: string; tempPassword: string; expiresInHours: number },
    locale?: 'fr' | 'en',
  ): Promise<boolean>;
}

export const WHATSAPP_CHANNEL = Symbol('WHATSAPP_CHANNEL');
```

```typescript
// channels/whatsapp/jifihub.whatsapp.channel.ts

@Injectable()
export class JifiHubWhatsAppChannel implements IWhatsAppChannel, OnModuleInit {
  readonly type = 'whatsapp' as const;

  constructor(
    private readonly configService: ConfigService,
    private readonly registry: ChannelRegistryService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);  // self-registration
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientPhone || !payload.renderedBody) return false;
    return this.sendText(payload.recipientPhone, payload.renderedBody);
  }

  async sendText(to: string, text: string): Promise<boolean> { /* ... */ }
  async checkContact(phone: string): Promise<boolean> { /* ... */ }
  async sendPasswordResetOtp(to, data): Promise<boolean> { /* renders template, calls sendText */ }
  async sendTemporaryPassword(to, data, locale): Promise<boolean> { /* ... */ }
}
```

Adding a Twilio provider in the future:

```typescript
// channels/whatsapp/twilio.whatsapp.channel.ts

@Injectable()
export class TwilioWhatsAppChannel implements IWhatsAppChannel, OnModuleInit {
  readonly type = 'whatsapp' as const;
  // Twilio-specific implementation — same interface, different internals
}
```

Switching providers in the module:

```typescript
// notifications.module.ts — the only line that changes
{ provide: WHATSAPP_CHANNEL, useClass: TwilioWhatsAppChannel }
//                           ↑ was JifiHubWhatsAppChannel
```

---

### 4.3 Email Channel

Same pattern as WhatsApp.

```typescript
// channels/email/email.channel.interface.ts

export interface IEmailChannel extends INotificationChannel {
  readonly type: 'email';
  sendPasswordResetOtp(
    to: string,
    data: { fullName: string; code: string; expiresInMinutes: number },
  ): Promise<boolean>;
  sendTemporaryPassword(
    to: string,
    data: { fullName: string; tempPassword: string; expiresInHours: number },
    locale?: 'fr' | 'en',
  ): Promise<boolean>;
}

export const EMAIL_CHANNEL = Symbol('EMAIL_CHANNEL');
```

```typescript
// channels/email/nodemailer.email.channel.ts

@Injectable()
export class NodemailerEmailChannel implements IEmailChannel, OnModuleInit {
  readonly type = 'email' as const;

  onModuleInit(): void {
    this.registry.register(this);
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientEmail || !payload.renderedBody) return false;
    return this.sendEmail({
      to: payload.recipientEmail,
      subject: payload.titleKey,  // resolved subject passed as renderedTitle by listener
      html: payload.renderedBody,
    });
  }
  // ... sendPasswordResetOtp, sendTemporaryPassword, sendEmail
}
```

---

### 4.4 In-App Channel & Gateway

The gateway is renamed from `NotificationsGateway` → `InAppGateway`. The `InAppChannel` wraps it and handles MongoDB persistence.

```typescript
// channels/in-app/in-app.channel.ts

@Injectable()
export class InAppChannel implements INotificationChannel, OnModuleInit {
  readonly type = 'in-app' as const;

  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly gateway: InAppGateway,
    private readonly registry: ChannelRegistryService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  /**
   * Persists one notification document and emits it over WebSocket.
   * Called once per recipient by NotificationDispatchService.
   */
  async deliver(payload: ChannelPayload): Promise<boolean> {
    try {
      const doc = await this.notificationModel.create({
        recipientId: payload.recipientId,
        townId: payload.resource?.townId,
        level: payload.level,
        action: payload.action,
        titleKey: payload.titleKey,
        titleParams: payload.titleParams,
        bodyKey: payload.bodyKey,
        bodyParams: payload.bodyParams,
        resource: payload.resource,
        read: false,
      });

      const mapped: INotification = {
        _id: doc._id.toString(),
        recipientId: payload.recipientId,
        townId: doc.townId,
        level: doc.level as NotificationLevel,
        action: doc.action as NotificationAction,
        titleKey: doc.titleKey,
        titleParams: doc.titleParams,
        bodyKey: doc.bodyKey,
        bodyParams: doc.bodyParams,
        resource: doc.resource as NotificationResource | undefined,
        read: false,
        createdAt: doc.createdAt?.toISOString() ?? new Date().toISOString(),
      };

      this.gateway.emitToUser(payload.recipientId, mapped);
      return true;
    } catch {
      return false;
    }
  }
}
```

---

### 4.5 Expo Push Channel

```typescript
// channels/push/expo-push.channel.ts

@Injectable()
export class ExpoPushChannel implements INotificationChannel, OnModuleInit {
  readonly type = 'push' as const;

  onModuleInit(): void {
    this.registry.register(this);
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientPushTokens?.length) return true; // nothing to do, not a failure

    const messages = payload.recipientPushTokens
      .filter((t) => this.isValidToken(t))
      .map((token) => ({
        to: token,
        title: payload.titleKey,   // client resolves i18n
        body: payload.bodyKey,
        data: {
          action: payload.action,
          resource: payload.resource,
          titleParams: payload.titleParams,
          bodyParams: payload.bodyParams,
        },
        sound: 'default' as const,
      }));

    if (messages.length === 0) return true;

    // batch POST to Expo, prune DeviceNotRegistered tokens
    await this.sendBatch(messages);
    return true;
  }

  private isValidToken(token: string): boolean { /* ... */ }
  private async sendBatch(messages: ExpoPushMessage[]): Promise<void> { /* ... */ }
}
```

---

### 4.6 Channel Registry

The registry is the only service that holds references to all active channels. Neither the dispatch service nor the listeners import concrete channel classes.

```typescript
// channel-registry.service.ts

import type { ChannelType, INotificationChannel, ChannelPayload } from './channels/channel.interface';

@Injectable()
export class ChannelRegistryService {
  private readonly logger = new Logger(ChannelRegistryService.name);
  private readonly channels = new Map<ChannelType, INotificationChannel>();

  /** Called by each channel in its onModuleInit */
  register(channel: INotificationChannel): void {
    this.channels.set(channel.type, channel);
    this.logger.log(`Channel registered: ${channel.type}`);
  }

  get<T extends INotificationChannel>(type: ChannelType): T | undefined {
    return this.channels.get(type) as T | undefined;
  }

  /**
   * Fan-out delivery to the requested channel types for a single recipient payload.
   * Uses Promise.allSettled so one failing channel never blocks the others.
   */
  async deliverTo(types: ChannelType[], payload: ChannelPayload): Promise<void> {
    const targets = types
      .map((t) => this.channels.get(t))
      .filter((ch): ch is INotificationChannel => ch !== undefined);

    const results = await Promise.allSettled(targets.map((ch) => ch.deliver(payload)));

    results.forEach((result, idx) => {
      if (result.status === 'rejected') {
        this.logger.warn(
          `Channel ${targets[idx]?.type} delivery failed: ${result.reason}`,
        );
      }
    });
  }
}
```

---

### 4.7 Event Definitions

Events are plain typed objects — no classes, no methods, no decorators. The event name constants live in one file so there is never a string duplication.

```typescript
// events/app.events.ts

export const AppEvent = {
  AUTH_PASSWORD_CHANGED:        'auth.password_changed',
  AUTH_ACCOUNT_SETUP_COMPLETE:  'auth.account_setup_complete',

  USER_ACCESS_GRANTED:          'user.access_granted',
  USER_ACCESS_REVOKED:          'user.access_revoked',
  USER_ROLE_CHANGED:            'user.role_changed',
  USER_TOWN_SCOPE_UPDATED:      'user.town_scope_updated',
  USER_MEMBER_REGISTERED:       'user.member_registered',
  USER_MEMBER_UPDATED:          'user.member_updated',
  USER_MEMBER_DELETED:          'user.member_deleted',
  USER_MEMBER_TRANSFERRED:      'user.member_transferred',

  ACTIVITY_CREATED:             'activity.created',
  ACTIVITY_UPDATED:             'activity.updated',
  ACTIVITY_CANCELLED:           'activity.cancelled',
  ACTIVITY_COMPLETED:           'activity.completed',
  ACTIVITY_DELETED:             'activity.deleted',
  ACTIVITY_RESCHEDULED:         'activity.rescheduled',
  ACTIVITY_LOCATION_CHANGED:    'activity.location_changed',
  ACTIVITY_REOPENED:            'activity.reopened',

  ATTENDANCE_RECORDED:          'attendance.recorded',
  ATTENDANCE_LOCKED:            'attendance.locked',
  ATTENDANCE_UNLOCKED:          'attendance.unlocked',

  REPORT_UPLOADED:              'report.uploaded',
  REPORT_DELETED:               'report.deleted',
  REPORT_UPLOAD_WARNING:        'report.upload_warning',

  DRIVE_FILE_UPLOADED:          'drive.file_uploaded',
  DRIVE_FILE_DELETED:           'drive.file_deleted',

  INTAKE_SUBMITTED:             'intake.submitted',
  INTAKE_APPROVED:              'intake.approved',
  INTAKE_REJECTED:              'intake.rejected',

  REMINDER_ACTIVITY_2_WEEKS:    'reminder.activity_2_weeks',
  REMINDER_ACTIVITY_1_WEEK:     'reminder.activity_1_week',
  REMINDER_REPORT_MISSING:      'reminder.report_missing',
  REMINDER_MONTHLY_DIGEST:      'reminder.monthly_digest',
  REMINDER_BIRTHDAY_TODAY:      'reminder.birthday_today',
  REMINDER_BIRTHDAY_UPCOMING:   'reminder.birthday_upcoming',

  SYSTEM_ANNOUNCEMENT:          'system.announcement',
} as const;

export type AppEventName = (typeof AppEvent)[keyof typeof AppEvent];
```

```typescript
// events/user.events.ts

export interface UserMemberRegisteredEvent {
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
}

export interface UserMemberUpdatedEvent {
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
  /**
   * Names of fields that were changed.
   * Drives specific notification body: 'phoneNumber' → "John's phone number was updated by Paul"
   */
  changedFields: string[];
}

export interface UserMemberDeletedEvent {
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
}

export interface UserAccessGrantedEvent {
  userId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
}

export interface UserAccessRevokedEvent {
  userId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
}

export interface UserRoleChangedEvent {
  userId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  townId: string;
  oldRole: string;
  newRole: string;
}

export interface UserMemberTransferredEvent {
  memberId: string;
  memberName: string;
  actorId: string;
  actorName: string;
  fromTownId: string;
  toTownId: string;
}

export interface UserTownScopeUpdatedEvent {
  userId: string;
  memberName: string;
  actorId: string;
  townId: string;
  addedTownIds: string[];
  removedTownIds: string[];
}
```

```typescript
// events/activity.events.ts

export interface ActivityCreatedEvent {
  activityId: string;
  activityTitle: string;
  actorId: string;
  actorName: string;
  hostTownId: string;
  includedTownIds: string[];
  scheduledDate: string;        // ISO string — appears in notification body
}

export interface ActivityUpdatedEvent {
  activityId: string;
  activityTitle: string;
  actorId: string;
  actorName: string;
  hostTownId: string;
  includedTownIds: string[];
  changedFields: string[];
  newDate?: string;             // present when date changed
  newLocation?: string;         // present when location changed
}

export interface ActivityCancelledEvent {
  activityId: string;
  activityTitle: string;
  actorId: string;
  actorName: string;
  hostTownId: string;
  includedTownIds: string[];
}

// ActivityCompletedEvent, ActivityDeletedEvent, ActivityReopenedEvent follow same shape
```

```typescript
// events/auth.events.ts

export interface AuthPasswordChangedEvent {
  userId: string;
  /** No actorId — this is always self-directed */
}

export interface AuthAccountSetupCompleteEvent {
  userId: string;
  memberName: string;
  townId: string;
  /** No actorId — user performed the action on their own account */
}
```

---

### 4.8 Notification Dispatch Service

This is the only service that knows about MongoDB, the channel registry, and recipient resolution. The old `createNotification()` logic moves here, cleaned up and split into focused private methods.

```typescript
// notification-dispatch.service.ts

import type { ChannelType, ChannelPayload } from './channels/channel.interface';
import type { NotificationTarget, NotificationLevel, NotificationAction, NotificationResource } from '@jrs/shared';

export interface DispatchOptions {
  channels: ChannelType[];
  level: NotificationLevel;
  action: NotificationAction;
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  resource?: NotificationResource;
  /**
   * Pre-rendered body for channels that cannot do i18n (WhatsApp, Email).
   * Listeners that use those channels must supply this.
   */
  renderedBody?: string;
  /**
   * Provide when recipients are already known (e.g. a single user).
   * Mutually exclusive with `target`.
   */
  recipientIds?: string[];
  /**
   * Provide when recipients must be resolved from a targeting query.
   * Mutually exclusive with `recipientIds`.
   */
  target?: NotificationTarget;
  /**
   * Always stripped from the final recipient list.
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
      if (recipients.length === 0) return;

      await Promise.allSettled(
        recipients.map((recipient) => this.deliverToRecipient(recipient, options)),
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Notification dispatch failed [${options.action}]: ${msg}`);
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
      level: options.level,
      action: options.action,
      resource: options.resource,
    };

    await this.registry.deliverTo(options.channels, payload);
  }

  private async resolveRecipients(options: DispatchOptions): Promise<UserDocument[]> {
    const baseQuery: QueryFilter<UserDocument> = {
      'account.hasAppAccess': true,
      'account.isAccessRevoked': { $ne: true },
      'account.status': { $ne: AccountStatus.REVOKED },
    };

    let candidates: UserDocument[];

    if (options.recipientIds && options.recipientIds.length > 0) {
      candidates = await this.userModel
        .find({
          ...baseQuery,
          _id: {
            $in: options.recipientIds
              .filter((id) => Types.ObjectId.isValid(id))
              .map((id) => new Types.ObjectId(id)),
          },
        })
        .exec();
    } else if (options.target) {
      candidates = await this.resolveFromTarget(options.target, baseQuery);
    } else {
      return [];
    }

    // Strip actor unconditionally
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
    const query = { ...baseQuery };

    if (target.roles?.length) {
      query.role = { $in: target.roles };
    }

    const townObjectIds = await this.resolveTownIds(target);

    if (townObjectIds.length > 0) {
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

  private async resolveTownIds(target: NotificationTarget): Promise<Types.ObjectId[]> {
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
        const found = await this.townModel.findOne({ code: new RegExp(`^${tid}$`, 'i') });
        if (found) result.push(found._id as Types.ObjectId);
      }
    }

    return result;
  }
}
```

---

### 4.9 Listeners

Listeners are `@Injectable()` classes decorated with `@OnEvent()`. They contain only notification decisions — no business logic.

```typescript
// listeners/user.listener.ts

import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { UserRole } from '@jrs/shared';
import { AppEvent } from '../events/app.events';
import type {
  UserMemberRegisteredEvent,
  UserMemberUpdatedEvent,
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserRoleChangedEvent,
  UserMemberTransferredEvent,
} from '../events/user.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { InAppGateway } from '../channels/in-app/in-app.gateway';

@Injectable()
export class UserNotificationListener {
  constructor(
    private readonly dispatch: NotificationDispatchService,
    private readonly gateway: InAppGateway,
  ) {}

  @OnEvent(AppEvent.USER_MEMBER_REGISTERED)
  async onMemberRegistered(event: UserMemberRegisteredEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_REGISTERED',
      titleKey: 'notifications:member.registeredTitle',
      bodyKey: 'notifications:member.registeredBody',
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: { entityType: 'MEMBER', entityId: event.memberId, townId: event.townId },
    });
  }

  @OnEvent(AppEvent.USER_MEMBER_UPDATED)
  async onMemberUpdated(event: UserMemberUpdatedEvent): Promise<void> {
    // Map changed fields to a specific, readable body key
    const bodyKey = event.changedFields.length === 1
      ? `notifications:member.updated.${event.changedFields[0]}Body`   // specific
      : 'notifications:member.updatedBody';                             // generic fallback

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_UPDATED',
      titleKey: 'notifications:member.updatedTitle',
      bodyKey,
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: { entityType: 'MEMBER', entityId: event.memberId, townId: event.townId },
    });
  }

  @OnEvent(AppEvent.USER_ACCESS_REVOKED)
  async onAccessRevoked(event: UserAccessRevokedEvent): Promise<void> {
    // Terminate active WebSocket session immediately — before notifications
    this.gateway.terminateSession(event.userId, 'ACCESS_REVOKED');

    // 1. Notify the revoked user
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.userId],
      level: 'ERROR',
      action: 'ACCESS_REVOKED',
      titleKey: 'notifications:access.revokedTitle',
      bodyKey: 'notifications:access.revokedBody',
      resource: {
        entityType: 'ACCESS',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'access',
      },
    });

    // 2. Broadcast in-app only to everyone else (no push — low priority)
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.userId,          // excludes the revoked user themselves
      target: { global: true },
      level: 'WARNING',
      action: 'ACCESS_REVOKED',
      titleKey: 'notifications:access.revokedBroadcastTitle',
      bodyKey: 'notifications:access.revokedBroadcastBody',
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: {
        entityType: 'ACCESS',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'access',
      },
    });
  }

  @OnEvent(AppEvent.USER_ROLE_CHANGED)
  async onRoleChanged(event: UserRoleChangedEvent): Promise<void> {
    // Notify the user whose role changed
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.userId],
      level: 'SUCCESS',
      action: 'ROLE_CHANGED',
      titleKey: 'notifications:access.roleChangedTitle',
      bodyKey: 'notifications:access.roleChangedBody',
      bodyParams: { newRole: event.newRole, actor: event.actorName },
      resource: {
        entityType: 'ACCESS',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'access',
      },
    });
  }

  @OnEvent(AppEvent.USER_MEMBER_TRANSFERRED)
  async onMemberTransferred(event: UserMemberTransferredEvent): Promise<void> {
    // Notify the transferred member
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.memberId],
      level: 'INFO',
      action: 'TOWN_TRANSFER',
      titleKey: 'notifications:member.transferredSelfTitle',
      bodyKey: 'notifications:member.transferredSelfBody',
      bodyParams: { actor: event.actorName },
      resource: { entityType: 'TOWN_TRANSFER', entityId: event.memberId, townId: event.toTownId },
    });

    // Notify AP/PC of the destination town
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.toTownId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'TOWN_TRANSFER',
      titleKey: 'notifications:member.transferredTitle',
      bodyKey: 'notifications:member.transferredBody',
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: { entityType: 'TOWN_TRANSFER', entityId: event.memberId, townId: event.toTownId },
    });
  }
}
```

```typescript
// listeners/auth.listener.ts

@Injectable()
export class AuthNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  /**
   * Fires when a user changes their own password (forgot-password flow or account settings).
   * Recipient is the user themselves — this is NOT a "notify others" event.
   * The actor is also the recipient so actorId is intentionally NOT set.
   */
  @OnEvent(AppEvent.AUTH_PASSWORD_CHANGED)
  async onPasswordChanged(event: AuthPasswordChangedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.userId],
      level: 'INFO',
      action: 'PASSWORD_CHANGED',
      titleKey: 'notifications:auth.passwordChangedTitle',
      bodyKey: 'notifications:auth.passwordChangedBody',
      resource: { entityType: 'SYSTEM', entityId: event.userId },
    });
  }

  /**
   * Fires after a user completes their initial password setup.
   * Notifies the town AP/PC that a new account is active.
   * actorId = userId so the new member is excluded from the coordinator notification.
   */
  @OnEvent(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE)
  async onAccountSetupComplete(event: AuthAccountSetupCompleteEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.userId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'SUCCESS',
      action: 'ACCESS_GRANTED',
      titleKey: 'notifications:auth.accountActivatedTitle',
      bodyKey: 'notifications:auth.accountActivatedBody',
      bodyParams: { name: event.memberName },
      resource: {
        entityType: 'MEMBER',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }
}
```

---

### 4.10 Module Registration

```typescript
// notifications.module.ts

import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

// Schemas
import { Notification, NotificationSchema } from '../../database/schemas/notification.schema';
import { Town, TownSchema } from '../../database/schemas/town.schema';
import { User, UserSchema } from '../../database/schemas/user.schema';

// Channel infrastructure
import { ChannelRegistryService } from './channel-registry.service';
import { InAppChannel } from './channels/in-app/in-app.channel';
import { InAppGateway } from './channels/in-app/in-app.gateway';
import { ExpoPushChannel } from './channels/push/expo-push.channel';
import { WHATSAPP_CHANNEL } from './channels/whatsapp/whatsapp.channel.interface';
import { JifiHubWhatsAppChannel } from './channels/whatsapp/jifihub.whatsapp.channel';
import { EMAIL_CHANNEL } from './channels/email/email.channel.interface';
import { NodemailerEmailChannel } from './channels/email/nodemailer.email.channel';

// Core
import { NotificationDispatchService } from './notification-dispatch.service';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';

// Listeners
import { AuthNotificationListener } from './listeners/auth.listener';
import { UserNotificationListener } from './listeners/user.listener';
import { ActivityNotificationListener } from './listeners/activity.listener';
import { AttendanceNotificationListener } from './listeners/attendance.listener';
import { ReportNotificationListener } from './listeners/report.listener';
import { IntakeNotificationListener } from './listeners/intake.listener';
import { SystemNotificationListener } from './listeners/system.listener';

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
        secret: config.get<string>('JWT_SECRET') ?? 'default_secret',
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRATION') ?? '7d' },
      }),
    }),
    ConfigModule,
  ],
  controllers: [NotificationsController],
  providers: [
    // Channel infrastructure
    ChannelRegistryService,
    InAppGateway,
    InAppChannel,
    ExpoPushChannel,
    { provide: WHATSAPP_CHANNEL, useClass: JifiHubWhatsAppChannel },
    { provide: EMAIL_CHANNEL,    useClass: NodemailerEmailChannel },

    // Core services
    NotificationDispatchService,
    NotificationsService,

    // Listeners
    AuthNotificationListener,
    UserNotificationListener,
    ActivityNotificationListener,
    AttendanceNotificationListener,
    ReportNotificationListener,
    IntakeNotificationListener,
    SystemNotificationListener,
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
```

---

## 5. How Domain Services Change

### Before (`users.service.ts` — member registered, ~18 lines)

```typescript
this.notificationsService
  .createNotification(
    {
      target: {
        townId: userTownId,
        roles: [UserRole.AP, UserRole.PC],
        excludeUserIds: [currentUser.id],
      },
      level: 'INFO',
      action: 'MEMBER_REGISTERED',
      titleKey: 'notifications:memberRegisteredTitle',
      bodyKey: 'notifications:memberRegisteredBody',
      bodyParams: { name: member.fullName },
      resource: {
        entityType: 'MEMBER',
        entityId: member._id.toString(),
        townId: userTownId,
        subTab: 'directory',
      },
      sendPush: true,
    },
    currentUser.id,
  )
  .catch((err) => this.logger.warn(`Failed to dispatch: ${err.message}`));
```

### After (`users.service.ts` — member registered, 7 lines)

```typescript
this.eventEmitter.emit(AppEvent.USER_MEMBER_REGISTERED, {
  memberId: member._id.toString(),
  memberName: member.fullName,
  actorId: currentUser.id,
  actorName: currentUser.fullName,
  townId: userTownId,
} satisfies UserMemberRegisteredEvent);
```

The service no longer needs to know about `NotificationsService`, targets, i18n keys, channel flags, or error handling. It just describes what happened.

### Constructor before

```typescript
constructor(
  // ...
  private readonly notificationsService: NotificationsService,
  private readonly whatsAppService: WhatsAppService,
  private readonly emailService: EmailService,
)
```

### Constructor after

```typescript
constructor(
  // ...
  private readonly eventEmitter: EventEmitter2,
  @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
  @Inject(EMAIL_CHANNEL)    private readonly email: IEmailChannel,
)
```

WhatsApp and Email are still injected directly because credential dispatch (temp password, invitations) is part of the action's direct response — not an event side-effect.

---

## 6. Auth Exception — Transactional Messages

Password reset OTPs and temporary password delivery are **not** events. They are synchronous parts of the HTTP response: the user requested the action, the server must respond with the credential. These stay as direct channel calls.

```typescript
// auth.service.ts — forgotPassword

// Inject via token, not concrete class
@Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
@Inject(EMAIL_CHANNEL)    private readonly email: IEmailChannel,

// Usage — same call sites, cleaner interface
if (user.phoneNumber) {
  await this.whatsApp.sendPasswordResetOtp(user.phoneNumber, {
    fullName: user.fullName,
    code,
    expiresInMinutes: 10,
  });
}

if (user.email) {
  await this.email.sendPasswordResetOtp(user.email, {
    fullName: user.fullName,
    code,
    expiresInMinutes: 10,
  });
}
```

After the password is successfully reset, `auth.service.ts` emits the event and nothing more:

```typescript
// auth.service.ts — after resetPassword succeeds
this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
  userId: user._id.toString(),
} satisfies AuthPasswordChangedEvent);
```

---

## 7. What Stays the Same

| Item | Status |
|---|---|
| `notifications.controller.ts` REST endpoints | Unchanged |
| `notifications.service.ts` user-facing reads | Unchanged (`getUserNotifications`, `getUnreadCount`, `markAsRead`, `markAllAsRead`, `registerPushToken`, `removePushToken`) |
| `notification.schema.ts` MongoDB schema | Unchanged |
| `INotification`, `NotificationAction`, `NotificationLevel`, `NotificationResource`, `NotificationTarget` in `@jrs/shared` | Unchanged |
| Socket.io room naming (`user:`, `town:`, `role:`) | Unchanged |
| Expo push token pruning on `DeviceNotRegistered` | Unchanged, lives in `ExpoPushChannel` |
| `terminateUserSession` / `terminateSession` | Unchanged, lives in `InAppGateway` |

---

## 8. Migration Steps

Execute in order. Each step is independently deployable — the old `createNotification()` calls continue working until step 11.

| Step | What |
|---|---|
| 1 | Create `channels/channel.interface.ts` with `INotificationChannel`, `ChannelPayload`, `ChannelType` |
| 2 | Create `WHATSAPP_CHANNEL` token and `IWhatsAppChannel` interface; move `WhatsAppService` → `JifiHubWhatsAppChannel`, add `onModuleInit` self-registration |
| 3 | Create `EMAIL_CHANNEL` token and `IEmailChannel` interface; move `EmailService` → `NodemailerEmailChannel`, add `onModuleInit` self-registration |
| 4 | Move `PushNotificationService` → `ExpoPushChannel`, same self-registration pattern |
| 5 | Rename `NotificationsGateway` → `InAppGateway`; create `InAppChannel` wrapping the gateway + MongoDB insert |
| 6 | Create `ChannelRegistryService` |
| 7 | Create `NotificationDispatchService` with `send()`, `resolveRecipients()`, `resolveFromTarget()` |
| 8 | Create all event types in `events/` |
| 9 | Create all listeners in `listeners/` |
| 10 | Rewrite `notifications.module.ts` to wire everything; verify the app boots |
| 11 | Refactor each domain service: replace `createNotification()` calls with `eventEmitter.emit()` — one service at a time, starting with `auth.service.ts` as it has the fewest calls |
| 12 | Update `services.module.ts`: remove `WhatsAppService`, `EmailService`, `NotificationService`; update all remaining injection sites to use tokens |
| 13 | Delete `services/notification.service.ts`, `services/notification.strategy.ts`, `services/whatsapp.service.ts`, `services/email.service.ts` |
