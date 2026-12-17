import type { SessionEndReason } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { User, type UserDocument } from '../../../database/schemas';
import { TokenService } from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { NotificationsService } from '../../notifications/notifications.service';

@Injectable()
export class SessionRevocationService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly tokens: TokenService,
    private readonly notifications: NotificationsService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /**
   * Ends every session of the user. Inside a `UnitOfWork`, the apps that are
   * connected right now are signed out once everything is saved.
   */
  async revokeAll(
    userId: string | Types.ObjectId,
    reason: SessionEndReason,
  ): Promise<void> {
    await this.userModel
      .updateOne({ _id: userId }, { lastLogoutAt: new Date() })
      .exec();
    await this.tokens.revokeAllForUser(userId);
    this.unitOfWork.afterCommit(() =>
      this.notifications.terminateUserSession(userId.toString(), reason),
    );
  }

  /** Ends one sign-in (one device); the other devices stay signed in. */
  async revokeSession(
    userId: Types.ObjectId,
    sessionId: string,
    reason: SessionEndReason,
  ): Promise<void> {
    await this.tokens.endSession(userId, sessionId);
    this.unitOfWork.afterCommit(() =>
      this.notifications.terminateDeviceSession(
        userId.toString(),
        sessionId,
        reason,
      ),
    );
  }
}
