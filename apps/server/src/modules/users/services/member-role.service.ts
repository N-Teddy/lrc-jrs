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
import {
  BadRequestAppException,
  ForbiddenAppException,
} from '../../../core/exceptions/app.exception';
import { refId } from '../../../core/utils/ref-id.util';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserMemberUpdatedEvent } from '../../notifications/events/user.events';
import type { UpdateMemberRoleDto } from '../dto';
import { assertAgeEligible } from '../helpers/assert-age-eligible.util';
import { auditSnapshot } from '../helpers/audit-snapshot.util';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';
import { PcQuotaService } from './pc-quota.service';
import { SecurityAuditService } from './security-audit.service';
import { SessionRevocationService } from './session-revocation.service';

@Injectable()
export class MemberRoleService {
  constructor(
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly eventEmitter: EventEmitter2,
    private readonly pcQuota: PcQuotaService,
    private readonly audit: SecurityAuditService,
    private readonly unitOfWork: UnitOfWork,
    private readonly sessionRevocation: SessionRevocationService,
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

    const user = await this.members.require(id);
    if (user._id.toString() === actor.id) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const wasPc = user.role === UserRole.PC;
    const before = auditSnapshot(user);

    if (dto.role === UserRole.PC) {
      assertAgeEligible(user.dateOfBirth, UserRole.PC);
    }
    const becomesPc = dto.role === UserRole.PC && !wasPc;
    if (becomesPc && !user.homeTownId) {
      throw new BadRequestAppException(ErrorCode.TOWN_NOT_FOUND);
    }

    const roleChanged = user.role !== dto.role;
    user.role = dto.role;
    await this.unitOfWork.run(async () => {
      if (becomesPc) await this.pcQuota.reservePlace(user.homeTownId);
      await user.save();
      await this.audit.append({
        actor,
        targetId: user._id.toString(),
        action: 'MEMBER_ROLE_CHANGED',
        before,
        after: auditSnapshot(user),
        ipAddress,
      });
      // The app holds the old rights: it signs in again to get the new ones.
      if (roleChanged) {
        await this.sessionRevocation.revokeAll(user._id, 'ACCOUNT_CHANGED');
      }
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
      await this.userHelper.present(populated),
      SuccessCode.MEMBER_UPDATED,
    );
  }
}
