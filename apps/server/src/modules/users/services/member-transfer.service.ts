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
import { assertCanTransferMember } from '../../../core/access/member-access.policy';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { refId } from '../../../core/utils/ref-id.util';
import { Town, type TownDocument } from '../../../database/schemas';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserMemberTransferredEvent } from '../../notifications/events/user.events';
import type { TransferTownDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';
import { TransferLedgerService } from './transfer-ledger.service';

@Injectable()
export class MemberTransferService {
  constructor(
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
    private readonly ledger: TransferLedgerService,
  ) {}

  async transferMember(
    userId: string,
    dto: TransferTownDto,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    const user = await this.members.require(userId);

    assertCanTransferMember(currentUser, user);

    const currentTownIdStr = refId(user.homeTownId);
    const before = {
      homeTownId: currentTownIdStr,
      role: user.role,
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };
    const destTownIdStr = dto.toTownId.toString();

    if (currentTownIdStr === destTownIdStr) {
      throw new BadRequestAppException(ErrorCode.TRANSFER_SAME_TOWN);
    }

    const destTown = await this.verify.requireById(
      this.townModel,
      dto.toTownId,
      {
        notFoundCode: ErrorCode.TOWN_NOT_FOUND,
        invalidIdCode: ErrorCode.TOWN_INVALID_ID,
      },
    );

    // Update member's home town
    user.homeTownId = new Types.ObjectId(destTownIdStr);

    // PC authority is town-bound: a transfer always removes the role.
    if (user.role === UserRole.PC) {
      user.role = UserRole.MEMBER;
    }
    if (user.account) user.account.allowedReadTownIds = [];

    await this.unitOfWork.run(async () => {
      await user.save();
      await this.ledger.record({
        memberId: user._id,
        fromTownId: new Types.ObjectId(currentTownIdStr),
        toTownId: new Types.ObjectId(destTownIdStr),
        transferredBy: currentUser.fullName || currentUser.id,
        reason: dto.reason?.trim() || undefined,
      });
      await this.audit.append({
        actor: currentUser,
        targetId: user._id.toString(),
        action: 'MEMBER_TRANSFERRED',
        before,
        after: {
          homeTownId: destTownIdStr,
          role: user.role,
          allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
        },
        ipAddress,
      });
      await this.sessionRevocation.revokeStored(user._id.toString());
    });
    this.sessionRevocation.closeLive(user._id.toString());

    const fromTown = currentTownIdStr
      ? await this.verify.require(
          this.townModel,
          { _id: currentTownIdStr },
          { required: false },
        )
      : null;
    const fromTownName = fromTown?.name || 'Former Town';
    const toTownName = destTown.name;

    this.eventEmitter.emit(AppEvent.USER_MEMBER_TRANSFERRED, {
      memberId: user._id.toString(),
      memberName: user.fullName,
      fromTownId: currentTownIdStr,
      fromTownName,
      toTownId: destTownIdStr,
      toTownName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberTransferredEvent);

    await user.populate('homeTownId');
    return operationResult(
      await this.userHelper.present(user),
      SuccessCode.TOWN_TRANSFERRED,
    );
  }
}
