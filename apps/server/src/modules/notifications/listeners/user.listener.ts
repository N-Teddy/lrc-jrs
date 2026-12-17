import { type NotificationResource, UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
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
  UserPcContactChangedEvent,
  UserTownScopeUpdatedEvent,
} from '../events/user.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

const about = (
  entityType: NotificationResource['entityType'],
  entityId: string,
  townId: string,
  subTab: 'directory' | 'access' = 'directory',
): NotificationResource => ({ entityType, entityId, townId, subTab });

@Injectable()
export class UserNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.USER_CREDENTIALS_ISSUED)
  onCredentialsIssued(event: UserCredentialsIssuedEvent): Promise<void> {
    return this.dispatch.toContact(event, {
      type: 'temporary-password',
      data: {
        fullName: event.fullName,
        tempPassword: event.temporaryPassword,
        expiresInHours: event.expiresInHours,
      },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_REGISTERED)
  onMemberRegistered(event: UserMemberRegisteredEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      level: 'INFO',
      action: 'MEMBER_REGISTERED',
      text: 'member.registered',
      bodyParams: {
        name: event.memberName,
        town: event.townName,
        actor: event.actorName,
      },
      resource: about('MEMBER', event.memberId, event.townId),
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_UPDATED)
  onMemberUpdated(event: UserMemberUpdatedEvent): Promise<void> {
    const [field, ...others] = event.changedFields;
    return this.dispatch.toGroup(
      {
        userIds: [event.memberId],
        townId: event.townId,
        roles: [UserRole.AP, UserRole.PC],
      },
      {
        level: 'INFO',
        action: 'MEMBER_UPDATED',
        text: 'member.updated',
        // A single change says what it is
        bodyText:
          field && others.length === 0
            ? `member.updated.${field}Body`
            : undefined,
        bodyParams: { name: event.memberName, actor: event.actorName },
        resource: about('MEMBER', event.memberId, event.townId),
      },
      event.actorId,
    );
  }

  /** Warns the administrators and the old phone and email of the PC. */
  @OnAppEvent(AppEvent.USER_PC_CONTACT_CHANGED)
  async onPcContactChanged(event: UserPcContactChangedEvent): Promise<void> {
    await this.dispatch.toGroup(
      { roles: [UserRole.AP] },
      {
        level: 'WARNING',
        action: 'MEMBER_UPDATED',
        text: 'member.contactChangedByPc',
        bodyParams: { name: event.memberName, actor: event.actorName },
        resource: about('MEMBER', event.memberId, event.townId),
      },
      event.actorId,
    );
    await this.dispatch.toContact(event, {
      type: 'contact-changed',
      data: { fullName: event.memberName, actor: event.actorName },
    });
  }

  @OnAppEvent(AppEvent.USER_MEMBER_DELETED)
  onMemberDeleted(event: UserMemberDeletedEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      level: 'WARNING',
      action: 'MEMBER_DELETED',
      text: 'member.deleted',
      bodyParams: {
        name: event.memberName,
        town: event.townName,
        actor: event.actorName,
      },
      resource: about('MEMBER', event.memberId, event.townId),
    });
  }

  /** Tells the member, the leaders of the town they move to, then those of the town they leave. */
  @OnAppEvent(AppEvent.USER_MEMBER_TRANSFERRED)
  async onMemberTransferred(event: UserMemberTransferredEvent): Promise<void> {
    const notice = {
      level: 'INFO',
      action: 'TOWN_TRANSFER',
      resource: about('TOWN_TRANSFER', event.memberId, event.toTownId),
    } as const;
    const move = {
      fromTown: event.fromTownName,
      toTown: event.toTownName,
      actor: event.actorName,
    };
    await this.dispatch.toPerson(event.memberId, {
      ...notice,
      text: 'member.transferredSelf',
      bodyParams: move,
    });
    await this.dispatch.toLeaders(
      { townId: event.toTownId, actorId: event.actorId },
      {
        ...notice,
        text: 'member.transferred',
        bodyParams: { name: event.memberName, ...move },
      },
    );
    // APs oversee every town and were told above, so only the PCs here.
    await this.dispatch.toGroup(
      {
        townId: event.fromTownId,
        roles: [UserRole.PC],
        excludeUserIds: [event.memberId],
      },
      {
        ...notice,
        resource: about('TOWN_TRANSFER', event.memberId, event.fromTownId),
        text: 'member.transferredOut',
        bodyParams: { name: event.memberName, ...move },
      },
      event.actorId,
    );
  }

  @OnAppEvent(AppEvent.USER_ACCESS_GRANTED)
  onAccessGranted(event: UserAccessGrantedEvent): Promise<void> {
    return this.dispatch.toPerson(event.userId, {
      level: 'SUCCESS',
      action: 'ACCESS_GRANTED',
      text: 'access.granted',
      resource: about('ACCESS', event.userId, event.townId, 'access'),
    });
  }

  @OnAppEvent(AppEvent.USER_ACCESS_REVOKED)
  async onAccessRevoked(event: UserAccessRevokedEvent): Promise<void> {
    // They can no longer open the app, so they are told by message
    await this.dispatch.toContact(event, {
      type: 'access-revoked',
      data: { fullName: event.memberName },
    });
    await this.dispatch.toLeaders(event, {
      level: 'WARNING',
      action: 'ACCESS_REVOKED',
      text: 'access.revokedBroadcast',
      bodyParams: { name: event.memberName, actor: event.actorName },
      resource: about('ACCESS', event.userId, event.townId, 'access'),
      push: false,
    });
  }

  /** Tells the new PC, the outgoing one, then the whole town. */
  @OnAppEvent(AppEvent.USER_PC_APPOINTED)
  async onPcAppointed(event: UserPcAppointedEvent): Promise<void> {
    const { newPcId, outgoingPcId, townId } = event;
    const bodyParams = { town: event.townName, actor: event.actorName };

    await this.dispatch.toPerson(newPcId, {
      level: 'SUCCESS',
      action: 'ROLE_CHANGED',
      text: 'access.pcAppointed',
      bodyParams,
      resource: about('MEMBER', newPcId, townId, 'access'),
    });

    // Losing access has its own event and message
    if (outgoingPcId && !event.outgoingPcRevoked) {
      await this.dispatch.toPerson(outgoingPcId, {
        level: 'WARNING',
        action: 'ROLE_CHANGED',
        text: 'access.pcSteppedDown',
        bodyParams,
        resource: about('MEMBER', outgoingPcId, townId, 'access'),
      });
    }

    await this.dispatch.toGroup(
      {
        townId,
        excludeUserIds: [newPcId, ...(outgoingPcId ? [outgoingPcId] : [])],
      },
      {
        level: 'INFO',
        action: 'ROLE_CHANGED',
        text: 'access.newPcAnnounced',
        bodyParams: { name: event.newPcName, town: event.townName },
        resource: about('MEMBER', newPcId, townId),
        push: false,
      },
      event.actorId,
    );
  }

  @OnAppEvent(AppEvent.USER_TOWN_SCOPE_UPDATED)
  onTownScopeUpdated(event: UserTownScopeUpdatedEvent): Promise<void> {
    return this.dispatch.toPerson(event.userId, {
      level: 'INFO',
      action: 'TOWN_SCOPE_UPDATED',
      text: 'access.townScopeUpdated',
      resource: about('ACCESS', event.userId, event.townId, 'access'),
    });
  }
}
