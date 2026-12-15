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
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserMemberTransferredEvent } from '../../notifications/events/user.events';
import type { TransferTownDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';

@Injectable()
export class MemberTransferService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly audit: SecurityAuditService,
  ) {}

  async transferMember(
    userId: string,
    dto: TransferTownDto,
    currentUser: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, userId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });

    if (currentUser.id === user._id.toString() && user.role === UserRole.PC) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    const currentTownIdStr = user.homeTownId?.toString();
    const before = {
      homeTownId: currentTownIdStr,
      role: user.role,
      isActivePC: user.isActivePC,
      allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
    };
    const destTownIdStr = dto.toTownId.toString();

    if (currentTownIdStr === destTownIdStr) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    const destTown = await this.verify.requireById(
      this.townModel,
      dto.toTownId,
      {
        notFoundCode: ErrorCode.TOWN_NOT_FOUND,
        invalidIdCode: ErrorCode.TOWN_INVALID_ID,
      },
    );

    // Build transfer record
    const transferRecord = {
      fromTownId: currentTownIdStr,
      toTownId: destTownIdStr,
      transferredAt: new Date().toISOString(),
      transferredBy: currentUser.fullName || currentUser.id,
      reason: dto.reason?.trim() || undefined,
    };

    if (!user.transferHistory) {
      user.transferHistory = [];
    }
    user.transferHistory.push(transferRecord as any);

    // Update member's home town
    user.homeTownId = new Types.ObjectId(destTownIdStr) as any;

    // PC authority is town-bound. A transfer always removes the coordinator role,
    // even if the legacy active flag was already false.
    const wasPc = user.role === UserRole.PC || user.isActivePC;
    user.isActivePC = false;
    if (user.role === UserRole.PC) {
      user.role = UserRole.MEMBER;
    }
    if (user.account) user.account.allowedReadTownIds = [];

    await user.save();
    await this.audit.append({
      actor: currentUser,
      targetId: user._id.toString(),
      action: 'MEMBER_TRANSFERRED',
      before,
      after: {
        homeTownId: destTownIdStr,
        role: user.role,
        isActivePC: user.isActivePC,
        allowedReadTownIds: [...(user.account.allowedReadTownIds ?? [])],
      },
      ipAddress,
    });
    await this.sessionRevocation.revokeUserSessions(user._id.toString());

    if (wasPc && currentTownIdStr) {
      const activePcCount = await this.verify.countActivePcs(currentTownIdStr);
      await this.townModel
        .findByIdAndUpdate(currentTownIdStr, { activePcCount })
        .exec();
    }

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
      fromTownId: currentTownIdStr ?? '',
      fromTownName,
      toTownId: destTownIdStr,
      toTownName,
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies UserMemberTransferredEvent);

    user.homeTownId = destTown as any;
    return operationResult(
      this.userHelper.mapUser(user),
      SuccessCode.TOWN_TRANSFERRED,
    );
  }
}
