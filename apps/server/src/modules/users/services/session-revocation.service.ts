import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { User, type UserDocument } from '../../../database/schemas';
import { TokenService } from '../../../shared/token';
import { NotificationsService } from '../../notifications/notifications.service';

@Injectable()
export class SessionRevocationService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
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
    await this.userModel
      .updateOne({ _id: userId }, { lastLogoutAt: new Date() })
      .exec();
    await this.tokens.revokeAllForUser(userId);
  }

  /** Signs out the apps that are connected right now. */
  closeLive(userId: string): void {
    this.notifications.terminateUserSession(userId, 'CREDENTIALS_CHANGED');
  }
}
