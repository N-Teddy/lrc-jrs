import { Injectable } from '@nestjs/common';
import { TokenService } from '../../../shared/token';
import { NotificationsService } from '../../notifications/notifications.service';
import { AccountPersistenceService } from './account-persistence.service';

@Injectable()
export class SessionRevocationService {
  constructor(
    private readonly accounts: AccountPersistenceService,
    private readonly tokens: TokenService,
    private readonly notifications: NotificationsService,
  ) {}

  async revokeUserSessions(userId: string): Promise<void> {
    await Promise.all([
      this.accounts.updateLastLogoutAt(userId),
      this.tokens.revokeAllForUser(userId),
    ]);
    this.notifications.terminateUserSession(userId, 'CREDENTIALS_CHANGED');
  }
}
