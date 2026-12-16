import { Injectable } from '@nestjs/common';
import { AppEvent } from '../events/app.events';
import type {
  AuthAccountSetupCompleteEvent,
  AuthPasswordChangedEvent,
  AuthPasswordResetRequestedEvent,
} from '../events/auth.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

@Injectable()
export class AuthNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  /** Confirms the change to the person who made it. */
  @OnAppEvent(AppEvent.AUTH_PASSWORD_CHANGED)
  onPasswordChanged({ userId }: AuthPasswordChangedEvent): Promise<void> {
    return this.dispatch.toPerson(userId, {
      level: 'INFO',
      action: 'PASSWORD_CHANGED',
      text: 'auth.passwordChanged',
      resource: { entityType: 'SYSTEM', entityId: userId },
    });
  }

  /** Tells the leaders that a new account finished its first sign-in. */
  @OnAppEvent(AppEvent.AUTH_ACCOUNT_SETUP_COMPLETE)
  onAccountSetupComplete({
    userId,
    townId,
    memberName,
  }: AuthAccountSetupCompleteEvent): Promise<void> {
    return this.dispatch.toLeaders(
      { townId, actorId: userId },
      {
        level: 'SUCCESS',
        action: 'ACCESS_GRANTED',
        text: 'auth.accountActivated',
        bodyParams: { name: memberName },
        resource: {
          entityType: 'MEMBER',
          entityId: userId,
          townId,
          subTab: 'directory',
        },
      },
    );
  }

  @OnAppEvent(AppEvent.AUTH_PASSWORD_RESET_REQUESTED)
  onPasswordResetRequested({
    phoneNumber,
    email,
    fullName,
    code,
    expiresInMinutes,
  }: AuthPasswordResetRequestedEvent): Promise<void> {
    // This message is only written in French so far
    return this.dispatch.toContact(
      { phoneNumber, email, locale: 'fr' },
      { type: 'password-reset', data: { fullName, code, expiresInMinutes } },
    );
  }
}
