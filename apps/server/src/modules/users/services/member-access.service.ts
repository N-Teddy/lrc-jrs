import {
  ErrorCode,
  type IAuthUser,
  type IUser,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import {
  isAccountRevoked,
  usableAccountStatus,
} from '../../../shared/account-access.util';
import { IntakeStatus } from '../../../shared/enums';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserTownScopeUpdatedEvent,
} from '../../notifications/events/user.events';
import type { UpdateAccessDto } from '../dto';
import { assertCanManageMemberAccess } from '../helpers/member-authorization.helper';
import { UserHelper } from '../helpers/user.helper';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';
import { TemporaryCredentialService } from './temporary-credential.service';

@Injectable()
export class MemberAccessService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly temporaryCredentials: TemporaryCredentialService,
    private readonly audit: SecurityAuditService,
  ) {}

  async updateAccess(
    id: string,
    dto: UpdateAccessDto,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    assertCanManageMemberAccess(currentUser, user);
    const before = {
      hasAppAccess: user.account.hasAppAccess,
      isAccessRevoked: isAccountRevoked(user),
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };

    if (dto.allowedReadTownIds !== undefined) {
      if (currentUser.role !== UserRole.AP) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      const townIds = [...new Set(dto.allowedReadTownIds)];
      if (user.homeTownId && townIds.includes(user.homeTownId.toString())) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      const townCount = await this.townModel
        .countDocuments({ _id: { $in: townIds } })
        .exec();
      if (townCount !== townIds.length) {
        throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
      }
      dto.allowedReadTownIds = townIds;
    }

    let accessGranted = false;
    let accessRevoked = false;
    let sessionsRevoked = false;

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    if (dto.hasAppAccess !== undefined) {
      if (dto.hasAppAccess && user.intakeStatus !== IntakeStatus.APPROVED) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      const wasAppAccess = user.account.hasAppAccess;
      user.account.hasAppAccess = dto.hasAppAccess;
      if (!dto.hasAppAccess) sessionsRevoked = true;

      if (dto.hasAppAccess && !wasAppAccess) {
        accessGranted = true;
        await this.temporaryCredentials.issue(
          user,
          user.preferredLanguage || dto.preferredLanguage || 'fr',
        );
      }
    }

    if (dto.isAccessRevoked !== undefined) {
      if (dto.isAccessRevoked) {
        accessRevoked = true;
        sessionsRevoked = true;
        user.account.status = AccountStatus.REVOKED;
      } else if (isAccountRevoked(user)) {
        user.account.status = usableAccountStatus(user);
      }
    }

    // Resend invite / generate fresh temporary password
    if (dto.resendInvite) {
      if (!user.isTemporaryPassword) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      await this.temporaryCredentials.issue(
        user,
        user.preferredLanguage || dto.preferredLanguage || 'fr',
      );
    }

    if (dto.allowedReadTownIds !== undefined) {
      user.account.allowedReadTownIds = dto.allowedReadTownIds;
      sessionsRevoked = true;
    }

    if (sessionsRevoked) user.lastLogoutAt = new Date();
    const saved = await user.save();
    const after = {
      hasAppAccess: user.account.hasAppAccess,
      isAccessRevoked: isAccountRevoked(user),
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_ACCESS_CHANGED',
        before,
        after,
        ipAddress,
      });
    }
    if (sessionsRevoked) {
      await this.sessionRevocation.revokeUserSessions(user._id.toString());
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
