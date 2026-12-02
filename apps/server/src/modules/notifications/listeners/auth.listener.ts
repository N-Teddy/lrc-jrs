import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AppEvent } from '../events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
} from '../events/auth.events';
import { NotificationDispatchService } from '../notification-dispatch.service';

@Injectable()
export class AuthNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  /**
   * Fires when a user changes their own password via any password-change flow.
   * The actor IS the recipient — actorId is intentionally omitted so the user
   * receives the confirmation notification.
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
   * Fires after a user completes their initial mandatory password setup.
   * Notifies town AP and PC that the new account is now active.
   * actorId = userId so the new member is not also notified here.
   */
  @OnEvent(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE)
  async onAccountSetupComplete(
    event: AuthAccountSetupCompleteEvent,
  ): Promise<void> {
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
