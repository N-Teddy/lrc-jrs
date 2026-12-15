import {
  type IAuthUser,
  type IUser,
  isJrAgeEligible,
  type OperationResult,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, QueryFilter, Types } from 'mongoose';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import {
  assertTownAccess,
  intakeTownIds,
} from '../../../core/access/town-access.policy';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { QueryFilterUtil } from '../../../core/utils/query-filter.util';
import { refId } from '../../../core/utils/ref-id.util';
import {
  AccountStatus,
  IntakeStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../../database/schemas';
import { IntakeReviewAction } from '../../../shared/enums';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { VerificationService } from '../../../shared/verification.service';
import { AppEvent } from '../../notifications/events/app.events';
import type {
  IntakeApprovedEvent,
  IntakeRejectedEvent,
} from '../../notifications/events/intake.events';
import type { ReviewMemberDto } from '../dto';
import { UserHelper } from '../helpers/user.helper';
import { MemberLookup } from './member-lookup.service';
import { TemporaryCredentialService } from './temporary-credential.service';

type NewApplicant = Pick<
  User,
  | 'fullName'
  | 'phoneNumber'
  | 'email'
  | 'avatarUrl'
  | 'gender'
  | 'dateOfBirth'
  | 'homeTownId'
  | 'registrationLinkId'
  | 'intakeNote'
  | 'integrationDate'
>;

type ReviewResult = OperationResult<{ success: boolean; member: IUser }>;

/** People who asked to join through a registration link, until a leader decides. */
@Injectable()
export class ApplicantService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    private readonly eventEmitter: EventEmitter2,
    private readonly verify: VerificationService,
    private readonly members: MemberLookup,
    private readonly userHelper: UserHelper,
    private readonly temporaryCredentials: TemporaryCredentialService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** True when a member or applicant already uses this phone or email. */
  async isKnown(phoneNumber: string, email?: string): Promise<boolean> {
    const known = await this.userModel.exists({
      $or: [{ phoneNumber }, ...(email ? [{ email }] : [])],
    });
    return Boolean(known);
  }

  async create(applicant: NewApplicant): Promise<UserDocument> {
    return new this.userModel({
      ...applicant,
      isJr: true,
      role: UserRole.MEMBER,
      intakeStatus: IntakeStatus.PENDING_REVIEW,
      account: {
        status: AccountStatus.PENDING_ACTIVATION,
        hasAppAccess: false,
        allowedReadTownIds: [],
      },
    }).save();
  }

  /** Everyone still waiting for a decision that this leader may see. */
  async getPending(
    scope: AuthorizedTownScope,
    currentUser: IAuthUser,
  ): Promise<IUser[]> {
    const filter: QueryFilter<UserDocument> = {
      intakeStatus: IntakeStatus.PENDING_REVIEW,
    };
    const townIds = intakeTownIds(currentUser, scope);
    if (townIds) filter.homeTownId = { $in: townIds };

    const applicants = await this.userModel
      .find(filter)
      .populate('homeTownId')
      .sort({ createdAt: -1 })
      .exec();
    return this.userHelper.presentMany(applicants);
  }

  async review(
    id: string,
    dto: ReviewMemberDto,
    currentUser: IAuthUser,
  ): Promise<ReviewResult> {
    const applicant = await this.members.require(id);
    await applicant.populate('homeTownId');
    this.verify.assertIntakePending(applicant);

    return dto.action === IntakeReviewAction.APPROVE
      ? this.approve(applicant, dto, currentUser)
      : this.reject(applicant, dto, currentUser);
  }

  private async approve(
    applicant: UserDocument,
    dto: ReviewMemberDto,
    currentUser: IAuthUser,
  ): Promise<ReviewResult> {
    applicant.intakeStatus = IntakeStatus.APPROVED;
    applicant.intakeRejectedAt = undefined;
    await this.applyCorrections(applicant, dto, currentUser);
    if (dto.notes) {
      applicant.intakeNote = applicant.intakeNote
        ? `${applicant.intakeNote} | Note: ${dto.notes}`
        : dto.notes;
    }

    // Access always starts with a fresh temporary password.
    const temporaryPassword =
      dto.grantAppAccess === true
        ? await this.temporaryCredentials.prepare(applicant)
        : undefined;
    if (dto.grantAppAccess === false) applicant.account.hasAppAccess = false;

    await this.unitOfWork.run(async () => {
      await applicant.save();
      if (temporaryPassword) {
        await this.temporaryCredentials.store(applicant._id, temporaryPassword);
      }
    });
    if (temporaryPassword) {
      this.temporaryCredentials.send(applicant, temporaryPassword);
    }

    await applicant.populate('homeTownId');
    this.eventEmitter.emit(AppEvent.INTAKE_APPROVED, {
      intakeId: applicant._id.toString(),
      memberId: applicant._id.toString(),
      memberName: applicant.fullName,
      townId: refId(applicant.homeTownId),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies IntakeApprovedEvent);

    return operationResult(
      { success: true, member: await this.userHelper.present(applicant) },
      SuccessCode.INTAKE_APPROVED,
    );
  }

  private async reject(
    applicant: UserDocument,
    dto: ReviewMemberDto,
    currentUser: IAuthUser,
  ): Promise<ReviewResult> {
    applicant.intakeStatus = IntakeStatus.REJECTED;
    applicant.intakeRejectedAt = new Date();
    if (dto.notes) {
      const reason = `Rejection Reason: ${dto.notes}`;
      applicant.intakeNote = applicant.intakeNote
        ? `${applicant.intakeNote} | ${reason}`
        : reason;
    }
    await applicant.save();

    this.eventEmitter.emit(AppEvent.INTAKE_REJECTED, {
      intakeId: applicant._id.toString(),
      applicantName: applicant.fullName,
      applicantPhone: applicant.phoneNumber ?? undefined,
      townId: refId(applicant.homeTownId),
      actorId: currentUser.id,
      actorName: currentUser.fullName,
    } satisfies IntakeRejectedEvent);

    return operationResult(
      { success: true, member: await this.userHelper.present(applicant) },
      SuccessCode.INTAKE_REJECTED,
    );
  }

  /** Details the leader corrected while approving. */
  private async applyCorrections(
    applicant: UserDocument,
    dto: ReviewMemberDto,
    currentUser: IAuthUser,
  ): Promise<void> {
    const exceptId: Types.ObjectId = applicant._id;
    if (dto.fullName?.trim()) applicant.fullName = dto.fullName.trim();

    const phone = PhoneSanitizer.toInternationalDigits(dto.phoneNumber ?? '');
    if (phone) {
      await this.members.assertContactFree({ phone, exceptId });
      applicant.phoneNumber = phone;
    }
    if (dto.email !== undefined) {
      const email = dto.email?.trim().toLowerCase() || undefined;
      await this.members.assertContactFree({ email, exceptId });
      applicant.email = email;
    }
    if (dto.gender) applicant.gender = dto.gender;
    if (dto.dateOfBirth) {
      applicant.dateOfBirth = dto.dateOfBirth;
      applicant.isJr = isJrAgeEligible(dto.dateOfBirth);
    }
    if (dto.homeTownId) {
      const town = await this.verify.require(
        this.townModel,
        QueryFilterUtil.townIdentifier(dto.homeTownId),
        { required: false },
      );
      if (town) {
        assertTownAccess(currentUser, town._id.toString(), 'write');
        applicant.homeTownId = town._id;
      }
    }
  }
}
