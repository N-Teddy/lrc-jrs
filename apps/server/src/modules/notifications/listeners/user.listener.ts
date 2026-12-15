import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InAppGateway } from '../channels/in-app/in-app.gateway';
import { AppEvent } from '../events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserCredentialsIssuedEvent,
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberTransferredEvent,
  UserMemberUpdatedEvent,
  UserPcAppointedEvent,
  UserRoleChangedEvent,
  UserTownScopeUpdatedEvent,
} from '../events/user.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

@Injectable()
export class UserNotificationListener {
  constructor(
    private readonly dispatch: NotificationDispatchService,
    private readonly gateway: InAppGateway,
  ) {}

  @OnAppEvent(AppEvent.USER_CREDENTIALS_ISSUED)
  async onCredentialsIssued(event: UserCredentialsIssuedEvent): Promise<void> {
    await this.dispatch.send({
      channels: [
        ...(event.phoneNumber ? (['whatsapp'] as const) : []),
        ...(event.email ? (['email'] as const) : []),
      ],
      directRecipients: [
        {
          recipientId: event.userId,
          phone: event.phoneNumber,
          email: event.email,
          locale: event.locale,
        },
      ],
      level: 'INFO',
      action: 'SYSTEM_ANNOUNCEMENT',
      titleKey: 'notifications:auth.temporaryPasswordTitle',
      bodyKey: 'notifications:auth.temporaryPasswordBody',
      deliveryTemplate: {
        type: 'temporary-password',
        data: {
          fullName: event.fullName,
          tempPassword: event.temporaryPassword,
          expiresInHours: event.expiresInHours,
        },
      },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_REGISTERED)
  async onMemberRegistered(event: UserMemberRegisteredEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'MEMBER_REGISTERED',
      titleKey: 'notifications:member.registeredTitle',
      bodyKey: 'notifications:member.registeredBody',
      bodyParams: {
        name: event.memberName,
        town: event.townName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'MEMBER',
        entityId: event.memberId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_UPDATED)
  async onMemberUpdated(event: UserMemberUpdatedEvent): Promise<void> {
    // Map changed fields to a specific, readable body key where possible
    const bodyKey =
      event.changedFields.length === 1
        ? `notifications:member.updated.${event.changedFields[0]}Body`
        : 'notifications:member.updatedBody';

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: {
        userIds: [event.memberId],
        townId: event.townId,
        roles: [UserRole.AP, UserRole.PC],
      },
      level: 'INFO',
      action: 'MEMBER_UPDATED',
      titleKey: 'notifications:member.updatedTitle',
      bodyKey,
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: {
        entityType: 'MEMBER',
        entityId: event.memberId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_DELETED)
  async onMemberDeleted(event: UserMemberDeletedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'MEMBER_DELETED',
      titleKey: 'notifications:member.deletedTitle',
      bodyKey: 'notifications:member.deletedBody',
      bodyParams: {
        name: event.memberName,
        town: event.townName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'MEMBER',
        entityId: event.memberId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_TRANSFERRED)
  async onMemberTransferred(event: UserMemberTransferredEvent): Promise<void> {
    // 1. Notify the transferred member themselves
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.memberId],
      level: 'INFO',
      action: 'TOWN_TRANSFER',
      titleKey: 'notifications:member.transferredSelfTitle',
      bodyKey: 'notifications:member.transferredSelfBody',
      bodyParams: {
        fromTown: event.fromTownName,
        toTown: event.toTownName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'TOWN_TRANSFER',
        entityId: event.memberId,
        townId: event.toTownId,
        subTab: 'directory',
      },
    });

    // 2. Notify AP and PC of the destination town (excluding the actor)
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.toTownId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'TOWN_TRANSFER',
      titleKey: 'notifications:member.transferredTitle',
      bodyKey: 'notifications:member.transferredBody',
      bodyParams: {
        name: event.memberName,
        fromTown: event.fromTownName,
        toTown: event.toTownName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'TOWN_TRANSFER',
        entityId: event.memberId,
        townId: event.toTownId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_ACCESS_GRANTED)
  async onAccessGranted(event: UserAccessGrantedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.userId],
      level: 'SUCCESS',
      action: 'ACCESS_GRANTED',
      titleKey: 'notifications:access.grantedTitle',
      bodyKey: 'notifications:access.grantedBody',
      resource: {
        entityType: 'ACCESS',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'access',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_ACCESS_REVOKED)
  async onAccessRevoked(event: UserAccessRevokedEvent): Promise<void> {
    // Terminate the revoked user's WebSocket session immediately
    this.gateway.terminateSession(event.userId, 'ACCESS_REVOKED');

    // 1. Tell the revoked user by message: they can no longer open the app
    await this.dispatch.send({
      channels: ['whatsapp', 'email'],
      directRecipients: [
        {
          recipientId: event.userId,
          phone: event.phoneNumber,
          email: event.email,
          locale: event.locale,
        },
      ],
      deliveryTemplate: {
        type: 'access-revoked',
        data: { fullName: event.memberName },
      },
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

    // 2. Broadcast in-app only to all other active users (no push — low urgency for others)
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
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

  @OnAppEvent(AppEvent.USER_ROLE_CHANGED)
  async onRoleChanged(event: UserRoleChangedEvent): Promise<void> {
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

  @OnAppEvent(AppEvent.USER_PC_APPOINTED)
  async onPcAppointed(event: UserPcAppointedEvent): Promise<void> {
    // 1. Notify the newly appointed PC
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.newPcId],
      level: 'SUCCESS',
      action: 'ROLE_CHANGED',
      titleKey: 'notifications:access.pcAppointedTitle',
      bodyKey: 'notifications:access.pcAppointedBody',
      bodyParams: { town: event.townName, actor: event.actorName },
      resource: {
        entityType: 'MEMBER',
        entityId: event.newPcId,
        townId: event.townId,
        subTab: 'access',
      },
    });

    // 2. Notify the outgoing PC, unless their access was revoked: that has its
    //    own event and message
    if (event.outgoingPcId && !event.outgoingPcRevoked) {
      await this.dispatch.send({
        channels: ['in-app', 'push'],
        recipientIds: [event.outgoingPcId],
        level: 'WARNING',
        action: 'ROLE_CHANGED',
        titleKey: 'notifications:access.pcSteppedDownTitle',
        bodyKey: 'notifications:access.pcSteppedDownBody',
        bodyParams: { town: event.townName, actor: event.actorName },
        resource: {
          entityType: 'MEMBER',
          entityId: event.outgoingPcId,
          townId: event.townId,
          subTab: 'access',
        },
      });
    }

    // 3. Town-wide announcement (excludes the new PC, outgoing PC, and actor)
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: {
        townId: event.townId,
        excludeUserIds: [
          event.newPcId,
          ...(event.outgoingPcId ? [event.outgoingPcId] : []),
        ],
      },
      level: 'INFO',
      action: 'ROLE_CHANGED',
      titleKey: 'notifications:access.newPcAnnouncedTitle',
      bodyKey: 'notifications:access.newPcAnnouncedBody',
      bodyParams: { name: event.newPcName, town: event.townName },
      resource: {
        entityType: 'MEMBER',
        entityId: event.newPcId,
        townId: event.townId,
        subTab: 'directory',
      },
    });
  }

  @OnAppEvent(AppEvent.USER_TOWN_SCOPE_UPDATED)
  async onTownScopeUpdated(event: UserTownScopeUpdatedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.userId],
      level: 'INFO',
      action: 'TOWN_SCOPE_UPDATED',
      titleKey: 'notifications:access.townScopeUpdatedTitle',
      bodyKey: 'notifications:access.townScopeUpdatedBody',
      resource: {
        entityType: 'ACCESS',
        entityId: event.userId,
        townId: event.townId,
        subTab: 'access',
      },
    });
  }
}
