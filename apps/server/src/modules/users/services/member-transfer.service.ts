import {
  AUTH_LIFETIMES,
  calculateAge,
  DateUtil,
  ErrorCode,
  type IAuthUser,
  type IUser,
  isJrAgeEligible,
  type OperationResult,
  operationResult,
  PaginationUtil,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { UserMapperUtil } from '../../../core/utils/user-mapper.util';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { MediaService } from '../../../services/media.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserAccessGrantedEvent,
  UserAccessRevokedEvent,
  UserCredentialsIssuedEvent,
  UserMemberDeletedEvent,
  UserMemberRegisteredEvent,
  UserMemberTransferredEvent,
  UserMemberUpdatedEvent,
  UserPcAppointedEvent,
  UserRoleChangedEvent,
  UserTownScopeUpdatedEvent,
} from '../../notifications/events/user.events';
import { WhatsAppContactVerifierService } from '../../notifications/whatsapp-contact-verifier.service';
import type {
  ChangeTownPcDto,
  CreateMemberDto,
  MemberQueryDto,
  TransferTownDto,
  UpdateAccessDto,
  UpdateMemberDto,
} from '../dto';

@Injectable()
export class MemberTransferService {
  private readonly logger = new Logger(MemberTransferService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly mediaService: MediaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly whatsAppContacts: WhatsAppContactVerifierService,
    private readonly verify: VerificationService,
  ) {
    void InjectModel;
    void Town;
  }

  /**
   * Helper to map a mongoose user document to a clean IUser object
   */
  private mapUser(doc: UserDocument): IUser {
    return UserMapperUtil.mapUser(doc);
  }

  async transferMember(
    userId: string,
    dto: TransferTownDto,
    currentUser: IAuthUser,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, userId, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
      invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
    });

    const currentTownIdStr = user.homeTownId?.toString();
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

    // If member was PC in old town, reset PC status in new town to avoid exceeding quota
    if (user.isActivePC) {
      user.isActivePC = false;
      if (user.role === UserRole.PC) {
        user.role = UserRole.MEMBER;
      }
    }

    await user.save();

    const fromTown = currentTownIdStr
      ? await this.townModel.findById(currentTownIdStr).exec()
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
    return operationResult(this.mapUser(user), SuccessCode.TOWN_TRANSFERRED);
  }
}
