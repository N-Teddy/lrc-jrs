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
import { ForbiddenAppException } from '../../../core/exceptions/app.exception';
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

@Injectable()
export class MemberRoleService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async updateRole(
    id: string,
    dto: UpdateMemberRoleDto,
    actor: IAuthUser,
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

    if (dto.role === UserRole.PC) {
      this.verify.assertJrEligible(user.dateOfBirth, UserRole.PC);
      if (!wasActivePc) await this.verify.assertPcQuota(user.homeTownId);
      user.isActivePC = true;
    } else {
      user.isActivePC = false;
    }

    user.role = dto.role;
    const saved = await user.save();

    if (user.homeTownId && (wasActivePc || dto.role === UserRole.PC)) {
      const activePcCount = await this.verify.countActivePcs(user.homeTownId);
      await this.townModel
        .findByIdAndUpdate(user.homeTownId, { activePcCount })
        .exec();
    }

    const populated = await saved.populate('homeTownId');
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
