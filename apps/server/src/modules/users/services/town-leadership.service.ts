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
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { BadRequestAppException } from '../../../core/exceptions/app.exception';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { UserMapperUtil } from '../../../core/utils/user-mapper.util';
import {
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  UserCredentialsIssuedEvent,
  UserPcAppointedEvent,
} from '../../notifications/events/user.events';
import type { ChangeTownPcDto } from '../dto';

@Injectable()
export class TownLeadershipService {
  private readonly logger = new Logger(TownLeadershipService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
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
  async changeTownPc(
    dto: ChangeTownPcDto,
    currentUser: IAuthUser,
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

    let outgoingPc: UserDocument | null = null;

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

      // Step down from PC role
      outgoingPc.role = UserRole.MEMBER;
      outgoingPc.isActivePC = false;

      if (dto.outgoingPcDisposition === 'revoke_access') {
        outgoingPc.account.isAccessRevoked = true;
        outgoingPc.account.hasAppAccess = false;
        outgoingPc.lastLogoutAt = new Date();
      } else {
        // Demote to regular member with app access intact
        outgoingPc.account.isAccessRevoked = false;
        outgoingPc.account.hasAppAccess = true;
      }

      await outgoingPc.save();
    }

    // 4. Verify PC quota for this town (max 2 active PCs)
    await this.verify.assertPcQuota(townObjectId);

    // 5. Promote new PC
    newPc.role = UserRole.PC;
    newPc.isActivePC = true;
    newPc.homeTownId = townObjectId;

    // Ensure new PC has app access enabled
    let generatedPassword: string | undefined;
    if (!newPc.account?.hasAppAccess || newPc.account?.isAccessRevoked) {
      newPc.account.hasAppAccess = true;
      newPc.account.isAccessRevoked = false;
      generatedPassword = PasswordGeneratorUtil.generateTemporaryPassword();
      newPc.passwordHash = await bcrypt.hash(generatedPassword, 10);
      newPc.tempPasswordHash = newPc.passwordHash;
      newPc.tempPasswordExpiresAt = DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      );
      newPc.isTemporaryPassword = true;
    }

    await newPc.save();

    if (generatedPassword) {
      this.dispatchCredentials(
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

    return operationResult(
      {
        newPc: this.mapUser(newPc),
        outgoingPc: outgoingPc ? this.mapUser(outgoingPc) : undefined,
      },
      outgoingPc
        ? SuccessCode.PC_LEADERSHIP_TRANSFERRED
        : SuccessCode.PC_APPOINTED,
    );
  }
}
