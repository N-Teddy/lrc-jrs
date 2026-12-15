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

  /** Ends every session of the user. */
  async revokeUserSessions(userId: string): Promise<void> {
    await this.revokeStored(userId);
    this.closeLive(userId);
  }

  /** Database part only, for use inside a UnitOfWork. Call `closeLive` after. */
  async revokeStored(userId: string): Promise<void> {
    await this.accounts.updateLastLogoutAt(userId);
    await this.tokens.revokeAllForUser(userId);
  }

  /** Signs out the apps that are connected right now. */
  closeLive(userId: string): void {
    this.notifications.terminateUserSession(userId, 'CREDENTIALS_CHANGED');
  }
}
