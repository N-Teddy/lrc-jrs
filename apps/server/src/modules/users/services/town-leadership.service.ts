import {
  AUTH_LIFETIMES,
  DateUtil,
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
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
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
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessRevokedEvent,
  UserPcAppointedEvent,
} from '../../notifications/events/user.events';
import type { ChangeTownPcDto } from '../dto';
import { contactOf } from '../helpers/member-contact.util';
import { UserHelper } from '../helpers/user.helper';
import { PcQuotaService } from './pc-quota.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';

@Injectable()
export class TownLeadershipService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /**
   * Transitions PC (Program Coordinator) leadership in a town.
   * Can replace an outgoing PC by either:
   * 1. Demoting them to a regular member (keeping member app access)
   * 2. Revoking their account access completely
   */
  async changeTownPc(
    dto: ChangeTownPcDto,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<
    OperationResult<{
      newPc: IUser;
      outgoingPc?: IUser;
    }>
  > {
    const town = await this.verify.requireById(this.townModel, dto.townId, {
      notFoundCode: ErrorCode.TOWN_NOT_FOUND,
      invalidIdCode: ErrorCode.TOWN_INVALID_ID,
    });
    const townObjectId = town._id as Types.ObjectId;

    // 2. Fetch new PC candidate
    const newPc = await this.verify.requireById(
      this.userModel,
      dto.newPcUserId,
      {
        notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
        invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
      },
    );

    // Validate age eligibility for PC (18-30)
    this.verify.assertJrEligible(newPc.dateOfBirth, UserRole.PC);
    const newPcBefore = {
      role: newPc.role,
      homeTownId: newPc.homeTownId?.toString(),
      hasAppAccess: newPc.account?.hasAppAccess,
      isAccessRevoked: isAccountRevoked(newPc),
    };

    let outgoingPc: UserDocument | null = null;
    let outgoingBefore: Record<string, unknown> = {};

    // 3. Handle outgoing PC if specified
    if (dto.outgoingPcUserId) {
      if (dto.outgoingPcUserId === dto.newPcUserId) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }

      outgoingPc = await this.verify.requireById(
        this.userModel,
        dto.outgoingPcUserId,
        {
          notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
          invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
        },
      );
      outgoingBefore = {
        role: outgoingPc.role,
        hasAppAccess: outgoingPc.account.hasAppAccess,
        isAccessRevoked: isAccountRevoked(outgoingPc),
      };
      // Step down from PC role
      outgoingPc.role = UserRole.MEMBER;

      if (dto.outgoingPcDisposition === 'revoke_access') {
        outgoingPc.account.status = AccountStatus.REVOKED;
        outgoingPc.account.hasAppAccess = false;
      } else {
        // Demote to regular member with app access intact
        if (isAccountRevoked(outgoingPc)) {
          outgoingPc.account.status = usableAccountStatus(outgoingPc);
        }
        outgoingPc.account.hasAppAccess = true;
      }
    }
    const outgoingRevoked = Boolean(outgoingPc && isAccountRevoked(outgoingPc));

    newPc.role = UserRole.PC;
    const previousTownId = newPc.homeTownId?.toString();
    if (previousTownId && previousTownId !== dto.townId) {
      newPc.transferHistory.push({
        fromTownId: previousTownId,
        toTownId: dto.townId,
        transferredAt: new Date().toISOString(),
        transferredBy: currentUser.fullName || currentUser.id,
      });
    }
    newPc.homeTownId = townObjectId;

    let generatedPassword: string | undefined;
    if (!newPc.account?.hasAppAccess || isAccountRevoked(newPc)) {
      newPc.account.hasAppAccess = true;
      generatedPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      newPc.passwordHash = await bcrypt.hash(generatedPassword, 10);
      newPc.tempPasswordHash = newPc.passwordHash;
      newPc.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      newPc.isTemporaryPassword = true;
      newPc.account.status = usableAccountStatus(newPc);
    }

    await this.unitOfWork.run(async () => {
      if (outgoingPc) {
        await outgoingPc.save();
        await this.audit.append({
          actor: currentUser,
          targetId: outgoingPc._id.toString(),
          action: 'TOWN_PC_REPLACED',
          before: outgoingBefore,
          after: {
            role: outgoingPc.role,
            hasAppAccess: outgoingPc.account.hasAppAccess,
            isAccessRevoked: outgoingRevoked,
          },
          ipAddress,
        });
        if (outgoingRevoked) {
          await this.sessionRevocation.revokeStored(outgoingPc._id.toString());
        }
      }
      // After the outgoing PC has left, so that the place is free.
      await this.pcQuota.reservePlace(townObjectId);
      await newPc.save();
      await this.audit.append({
        actor: currentUser,
        targetId: newPc._id.toString(),
        action: 'TOWN_PC_APPOINTED',
        before: newPcBefore,
        after: {
          role: newPc.role,
          homeTownId: newPc.homeTownId?.toString(),
          hasAppAccess: newPc.account?.hasAppAccess,
          isAccessRevoked: isAccountRevoked(newPc),
        },
        ipAddress,
      });
    });

    if (generatedPassword) {
      this.userHelper.dispatchCredentialsIssued(
        newPc._id.toString(),
        newPc.fullName,
        newPc.phoneNumber,
        newPc.email,
        generatedPassword,
      );
    }

    // Emit a single event — the listener handles new PC, outgoing PC, and town broadcast
    const townName = town.name || 'Town';
    this.eventEmitter.emit(AppEvent.USER_PC_APPOINTED, {
      newPcId: newPc._id.toString(),
      newPcName: newPc.fullName,
      outgoingPcId: outgoingPc?._id.toString(),
      outgoingPcName: outgoingPc?.fullName,
      outgoingPcRevoked: dto.outgoingPcDisposition === 'revoke_access',
      townId: dto.townId,
      townName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserPcAppointedEvent);

    if (outgoingPc && outgoingRevoked) {
      this.sessionRevocation.closeLive(outgoingPc._id.toString());
      this.eventEmitter.emit(AppEvent.USER_ACCESS_REVOKED, {
        userId: outgoingPc._id.toString(),
        memberName: outgoingPc.fullName,
        townId: refId(outgoingPc.homeTownId),
        actorId: currentUser.id,
        actorName: currentUser.fullName,
        ...contactOf(outgoingPc),
      } satisfies UserAccessRevokedEvent);
    }

    return operationResult(
      {
        newPc: this.userHelper.mapUser(newPc),
        outgoingPc: outgoingPc
          ? this.userHelper.mapUser(outgoingPc)
          : undefined,
      },
      outgoingPc
        ? SuccessCode.PC_LEADERSHIP_TRANSFERRED
        : SuccessCode.PC_APPOINTED,
    );
  }
}
