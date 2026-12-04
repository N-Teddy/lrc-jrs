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
export class MemberAccessService {
  private readonly logger = new Logger(MemberAccessService.name);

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

  async updateAccess(
    id: string,
    dto: UpdateAccessDto,
    _currentUser: IAuthUser,
  ): Promise<OperationResult<IUser>> {
    const user = await this.verify.requireById(this.userModel, id, {
      notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
    });

    let accessGranted = false;
    let accessRevoked = false;

    if (dto.preferredLanguage) {
      user.preferredLanguage = dto.preferredLanguage;
    }

    if (dto.hasAppAccess !== undefined) {
      const wasAppAccess = user.account.hasAppAccess;
      user.account.hasAppAccess = dto.hasAppAccess;

      if (dto.hasAppAccess && !wasAppAccess) {
        accessGranted = true;
        // Invite to app
        const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
        const hash = await bcrypt.hash(tempPassword, 10);
        user.passwordHash = hash;
        user.tempPasswordHash = hash;
        user.tempPasswordExpiresAt = DateUtil.addHours(
          DateUtil.now(),
          AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
        );
        user.isTemporaryPassword = true;
        user.account.isAccessRevoked = false;
        user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

        this.dispatchCredentials(
          user._id.toString(),
          user.fullName,
          user.phoneNumber,
          user.email,
          tempPassword,
          user.preferredLanguage || dto.preferredLanguage || 'fr',
        );
      }
    }

    if (dto.isAccessRevoked !== undefined) {
      user.account.isAccessRevoked = dto.isAccessRevoked;
      if (dto.isAccessRevoked) {
        accessRevoked = true;
        user.account.status = AccountStatus.REVOKED;
      } else if (user.account.status === AccountStatus.REVOKED) {
        user.account.status = AccountStatus.ACTIVE;
      }
    }

    // Resend invite / generate fresh temporary password
    if (dto.resendInvite) {
      if (!user.isTemporaryPassword) {
        throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
      }
      const tempPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      const hash = await bcrypt.hash(tempPassword, 10);
      user.passwordHash = hash;
      user.tempPasswordHash = hash;
      user.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      user.isTemporaryPassword = true;
      user.account.hasAppAccess = true;
      user.account.isAccessRevoked = false;
      user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;

      this.dispatchCredentials(
        user._id.toString(),
        user.fullName,
        user.phoneNumber,
        user.email,
        tempPassword,
        user.preferredLanguage || dto.preferredLanguage || 'fr',
      );
    }

    if (dto.allowedReadTownIds !== undefined) {
      user.account.allowedReadTownIds = dto.allowedReadTownIds;
    }

    const saved = await user.save();
    const populated = await saved.populate('homeTownId');

    if (accessGranted) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_GRANTED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
        actorName: _currentUser.fullName,
      } satisfies UserAccessGrantedEvent);
    } else if (accessRevoked) {
      this.eventEmitter.emit(AppEvent.USER_ACCESS_REVOKED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
        actorName: _currentUser.fullName,
      } satisfies UserAccessRevokedEvent);
    } else if (dto.allowedReadTownIds !== undefined) {
      this.eventEmitter.emit(AppEvent.USER_TOWN_SCOPE_UPDATED, {
        userId: user._id.toString(),
        memberName: user.fullName,
        townId: user.homeTownId?.toString() ?? '',
        actorId: _currentUser.id,
      } satisfies UserTownScopeUpdatedEvent);
    }

    const successCode = dto.resendInvite
      ? SuccessCode.ACCESS_CREDENTIALS_RESENT
      : dto.isAccessRevoked === true
        ? SuccessCode.ACCESS_REVOKED
        : SuccessCode.ACCESS_UPDATED;

    return operationResult(this.mapUser(populated), successCode);
  }

  /**
   * Deactivates or removes a member (AP only)
   */
  private dispatchCredentials(
    userId: string,
    name: string,
    phone: string,
    email?: string,
    tempPassword?: string,
    language: 'fr' | 'en' = 'fr',
  ): void {
    if (!tempPassword) return;

    this.eventEmitter.emit(AppEvent.USER_CREDENTIALS_ISSUED, {
      userId,
      fullName: name,
      temporaryPassword: tempPassword,
      expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      phoneNumber: phone,
      email,
      locale: language,
    } satisfies UserCredentialsIssuedEvent);
  }

  /**
   * Transitions PC (Program Coordinator) leadership in a town.
   * Can replace an outgoing PC by either:
   * 1. Demoting them to a regular member (keeping member app access)
   * 2. Revoking their account access completely
   */
}
