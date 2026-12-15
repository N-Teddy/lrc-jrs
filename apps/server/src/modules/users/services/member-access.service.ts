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
import { assertCanManageMemberAccess } from '../../../core/access/member-access.policy';
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { refId } from '../../../core/utils/ref-id.util';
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
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserTownScopeUpdatedEvent,
} from '../../notifications/events/user.events';
import type { UpdateAccessDto } from '../dto';
import { contactOf } from '../helpers/member-contact.util';
import { UserHelper } from '../helpers/user.helper';
import { PcQuotaService } from './pc-quota.service';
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
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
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
    let needsNewPassword = false;

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    if (dto.hasAppAccess !== undefined) {
      if (dto.hasAppAccess && user.intakeStatus !== IntakeStatus.APPROVED) {
        throw new BadRequestAppException(ErrorCode.MEMBER_NOT_APPROVED);
      }
      const wasAppAccess = user.account.hasAppAccess;
      user.account.hasAppAccess = dto.hasAppAccess;
      if (!dto.hasAppAccess) sessionsRevoked = true;

      if (dto.hasAppAccess && !wasAppAccess) {
        accessGranted = true;
        needsNewPassword = true;
      }
    }

    // Granting access gives a revoked account a fresh start.
    if (
      isAccountRevoked(user) &&
      (accessGranted || dto.isAccessRevoked === false)
    ) {
      user.account.status = usableAccountStatus(user);
    }
    if (dto.isAccessRevoked) {
      accessRevoked = true;
      sessionsRevoked = true;
      needsNewPassword = false;
      user.account.status = AccountStatus.REVOKED;
    }

    // A resent invite replaces the temporary password. It never restores access.
    if (dto.resendInvite) {
      if (isAccountRevoked(user)) {
        throw new BadRequestAppException(ErrorCode.MEMBER_ACCESS_REVOKED);
      }
      if (!user.account.hasAppAccess) {
        throw new BadRequestAppException(ErrorCode.MEMBER_HAS_NO_ACCESS);
      }
      if (!accessGranted && !user.isTemporaryPassword) {
        throw new BadRequestAppException(ErrorCode.INVITE_ALREADY_USED);
      }
      needsNewPassword = true;
    }
    const temporaryPassword = needsNewPassword
      ? await this.temporaryCredentials.prepare(user)
      : undefined;

    if (dto.allowedReadTownIds !== undefined) {
      user.account.allowedReadTownIds = dto.allowedReadTownIds;
      sessionsRevoked = true;
    }

    const becomesActivePc =
      user.role === UserRole.PC &&
      before.isAccessRevoked &&
      !isAccountRevoked(user);
    const after = {
      hasAppAccess: user.account.hasAppAccess,
      isAccessRevoked: isAccountRevoked(user),
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };
    await this.unitOfWork.run(async () => {
      if (becomesActivePc) await this.pcQuota.reservePlace(user.homeTownId);
      await user.save();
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
        await this.sessionRevocation.revokeStored(user._id.toString());
      }
    });
    if (sessionsRevoked) this.sessionRevocation.closeLive(user._id.toString());
    if (temporaryPassword) {
      this.temporaryCredentials.send(user, temporaryPassword);
    }
    const townId = refId(user.homeTownId);
    const populated = await user.populate('homeTownId');
    if (accessGranted) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_GRANTED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
      } satisfies UserAccessGrantedEvent);
    } else if (accessRevoked) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_REVOKED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId,
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        ...contactOf(user),
      } satisfies UserAccessRevokedEvent);
    } else if (dto.allowedReadTownIds !== undefined) {
      this.eventEmitter.emit(AppEvent.USER_TOWN_SCOPE_UPDATED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId,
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
