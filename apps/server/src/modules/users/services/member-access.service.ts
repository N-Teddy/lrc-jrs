import {
  AUTH_LIFETIMES,
  DateUtil,
  ErrorCode,
  type IAuthUser,
  type IUser,
  type OperationResult,
  operationResult,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import {
  AccountStatus,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { TokenService } from '../../../shared/token/token.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserTownScopeUpdatedEvent,
} from '../../notifications/events/user.events';
import { NotificationsService } from '../../notifications/notifications.service';
import type { UpdateAccessDto } from '../dto';
import { assertCanManageMemberAccess } from '../helpers/member-authorization.helper';
import { UserHelper } from '../helpers/user.helper';

@Injectable()
export class MemberAccessService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly tokenService: TokenService,
    private readonly notifications: NotificationsService,
  ) {}

  async updateAccess(
    id: string,
    dto: UpdateAccessDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    assertCanManageMemberAccess(currentUser, user);

    let accessGranted = false;
    let accessRevoked = false;
    let sessionsRevoked = false;

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    if (dto.hasAppAccess !== undefined) {
      const wasAppAccess = user.account.hasAppAccess;
      user.account.hasAppAccess = dto.hasAppAccess;
      if (!dto.hasAppAccess) sessionsRevoked = true;

      if (dto.hasAppAccess && !wasAppAccess) {
        accessGranted = true;
        // Invite to app
        const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
        const hash = await bcrypt.hash(tempPassword, 10);
        user.passwordHash = hash;
        user.tempPasswordHash = hash;
        user.tempPasswordExpiresAt = DateUtil.addHours(
          DateUtil.now(),
          AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
        );
        user.isTemporaryPassword = true;
        user.account.isAccessRevoked = false;
        user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

        this.userHelper.dispatchCredentialsIssued(
          user._id.toString(),
          user.fullName,
          user.phoneNumber,
          user.email,
          tempPassword,
          user.preferredLanguage || dto.preferredLanguage || 'fr',
        );
      }
    }

    if (dto.isAccessRevoked !== undefined) {
      user.account.isAccessRevoked = dto.isAccessRevoked;
      if (dto.isAccessRevoked) {
        accessRevoked = true;
        sessionsRevoked = true;
        user.account.status = AccountStatus.REVOKED;
      } else if (user.account.status === AccountStatus.REVOKED) {
        user.account.status = AccountStatus.ACTIVE;
      }
    }

    // Resend invite / generate fresh temporary password
    if (dto.resendInvite) {
      if (!user.isTemporaryPassword) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      const hash = await bcrypt.hash(tempPassword, 10);
      user.passwordHash = hash;
      user.tempPasswordHash = hash;
      user.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      user.isTemporaryPassword = true;
      user.account.hasAppAccess = true;
      user.account.isAccessRevoked = false;
      user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

      this.userHelper.dispatchCredentialsIssued(
        user._id.toString(),
        user.fullName,
        user.phoneNumber,
        user.email,
        tempPassword,
        user.preferredLanguage || dto.preferredLanguage || 'fr',
      );
    }

    if (dto.allowedReadTownIds !== undefined) {
      user.account.allowedReadTownIds = dto.allowedReadTownIds;
    }

    if (sessionsRevoked) user.lastLogoutAt = new Date();
    const saved = await user.save();
    if (sessionsRevoked) {
      await this.tokenService.revokeAllForUser(user._id);
      if (!accessRevoked) {
        this.notifications.terminateUserSession(
          user._id.toString(),
          'ACCESS_DISABLED',
        );
      }
    }
    const populated = await saved.populate('homeTownId');

    if (accessGranted) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_GRANTED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies UserAccessGrantedEvent);
    } else if (accessRevoked) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_REVOKED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies UserAccessRevokedEvent);
    } else if (dto.allowedReadTownIds !== undefined) {
      this.eventEmitter.emit(AppEvent.USER_TOWN_SCOPE_UPDATED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: currentUser.id,
      } satisfies UserTownScopeUpdatedEvent);
    }

    const successCode = dto.resendInvite
      ? SuccessCode.ACCESS_CREDENTIALS_RESENT
      : dto.isAccessRevoked === true
        ? SuccessCode.ACCESS_REVOKED
        : SuccessCode.ACCESS_UPDATED;

    return operationResult(this.userHelper.mapUser(populated), successCode);
  }
}
