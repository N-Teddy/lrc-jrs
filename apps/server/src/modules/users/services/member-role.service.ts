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
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserMemberUpdatedEvent } from '../../notifications/events/user.events';
import type { UpdateMemberRoleDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { PcQuotaService } from './pc-quota.service';
import { SecurityAuditService } from './security-audit.service';

@Injectable()
export class MemberRoleService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly eventEmitter: EventEmitter2,
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
  ) {}

  async updateRole(
    id: string,
    dto: UpdateMemberRoleDto,
    actor: IAuthUser,
    ipAddress?: string,
  ): Promise<OperationResult<IUser>> {
    if (actor.role !== UserRole.AP) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });
    if (user._id.toString() === actor.id) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const wasActivePc = user.role === UserRole.PC && user.isActivePC;
    const before = { role: user.role, isActivePC: user.isActivePC };

    if (dto.role === UserRole.PC) {
      this.verify.assertJrEligible(user.dateOfBirth, UserRole.PC);
    }
    let saved: UserDocument;
    if (dto.role === UserRole.PC && !wasActivePc) {
      if (!user.homeTownId) {
        throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
      }
      const townId = user.homeTownId;
      saved = await this.pcQuota.withTownLock(townId, async () => {
        await this.pcQuota.assertAvailable(townId);
        user.isActivePC = true;
        user.role = dto.role;
        const result = await user.save();
        const activePcCount = await this.verify.countActivePcs(townId);
        await this.townModel
          .findByIdAndUpdate(townId, { activePcCount })
          .exec();
        return result;
      });
    } else {
      user.isActivePC = dto.role === UserRole.PC;
      user.role = dto.role;
      saved = await user.save();
    }

    if (user.homeTownId && wasActivePc && dto.role !== UserRole.PC) {
      const activePcCount = await this.verify.countActivePcs(user.homeTownId);
      await this.townModel
        .findByIdAndUpdate(user.homeTownId, { activePcCount })
        .exec();
    }

    const populated = await saved.populate('homeTownId');
    await this.audit.append({
      actor,
      targetId: user._id.toString(),
      action: 'MEMBER_ROLE_CHANGED',
      before,
      after: { role: user.role, isActivePC: user.isActivePC },
      ipAddress,
    });
    this.eventEmitter.emit(AppEvent.USER_MEMBER_UPDATED, {
      memberId: user._id.toString(),
      memberName: user.fullName,
      townId: user.homeTownId?.toString() ?? '',
      actorId: actor.id,
      actorName: actor.fullName,
      changedFields: ['role'],
    } satisfies UserMemberUpdatedEvent);

    return operationResult(
      this.userHelper.mapUser(populated),
      SuccessCode.MEMBER_UPDATED,
    );
  }
}
