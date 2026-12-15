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
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { refId } from '../../../core/utils/ref-id.util';
import {
  AccountStatus,
  Town,
  type TownDocument,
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
import { MemberLookup } from './member-lookup.service';
import { PcQuotaService } from './pc-quota.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';
import {
  TemporaryCredentialService,
  type TemporaryPassword,
} from './temporary-credential.service';
import { TransferLedgerService } from './transfer-ledger.service';

@Injectable()
export class TownLeadershipService {
  constructor(
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly temporaryCredentials: TemporaryCredentialService,
    private readonly unitOfWork: UnitOfWork,
    private readonly ledger: TransferLedgerService,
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
    const newPc = await this.members.require(dto.newPcUserId);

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

      outgoingPc = await this.members.require(dto.outgoingPcUserId);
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
    const previousTownId = newPc.homeTownId;
    const changesTown =
      previousTownId && previousTownId.toString() !== townObjectId.toString();
    newPc.homeTownId = townObjectId;

    let temporaryPassword: TemporaryPassword | undefined;
    if (!newPc.account?.hasAppAccess || isAccountRevoked(newPc)) {
      temporaryPassword = await this.temporaryCredentials.prepare(newPc);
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
      if (temporaryPassword) {
        await this.temporaryCredentials.store(newPc._id, temporaryPassword);
      }
      if (changesTown) {
        await this.ledger.record({
          memberId: newPc._id,
          fromTownId: previousTownId,
          toTownId: townObjectId,
          transferredBy: currentUser.fullName || currentUser.id,
        });
      }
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

    if (temporaryPassword) {
      this.temporaryCredentials.send(newPc, temporaryPassword);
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
        newPc: await this.userHelper.present(newPc),
        outgoingPc: outgoingPc
          ? await this.userHelper.present(outgoingPc)
          : undefined,
      },
      outgoingPc
        ? SuccessCode.PC_LEADERSHIP_TRANSFERRED
        : SuccessCode.PC_APPOINTED,
    );
  }
}
