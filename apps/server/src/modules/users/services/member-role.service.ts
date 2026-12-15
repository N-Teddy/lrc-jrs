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
import { refId } from '../../../core/utils/ref-id.util';
import { User, type UserDocument } from '../../../database/schemas';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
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
    private readonly verify: VerificationService,
    private readonly userHelper: UserHelper,
    private readonly eventEmitter: EventEmitter2,
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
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
    const wasPc = user.role === UserRole.PC;
    const before = { role: user.role };

    if (dto.role === UserRole.PC) {
      this.verify.assertJrEligible(user.dateOfBirth, UserRole.PC);
    }
    const becomesPc = dto.role === UserRole.PC && !wasPc;
    if (becomesPc && !user.homeTownId) {
      throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
    }

    user.role = dto.role;
    await this.unitOfWork.run(async () => {
      if (becomesPc) await this.pcQuota.reservePlace(user.homeTownId);
      await user.save();
      await this.audit.append({
        actor,
        targetId: user._id.toString(),
        action: 'MEMBER_ROLE_CHANGED',
        before,
        after: { role: user.role },
        ipAddress,
      });
    });

    const populated = await user.populate('homeTownId');
    this.eventEmitter.emit(AppEvent.USER_MEMBER_UPDATED, {
      memberId: user._id.toString(),
      memberName: user.fullName,
      townId: refId(user.homeTownId),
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
