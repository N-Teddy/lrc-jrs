import {
  calculateAge,
  DateUtil,
  ErrorCode,
  type IAuthUser,
  isJrAgeEligible,
  JR_AGE_RANGE,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
  GoneAppException,
  NotFoundAppException,
} from '../core/exceptions/app.exception';
import { PhoneSanitizer } from '../core/utils/phone-sanitizer.util';
import type {
  RegistrationLinkDocument,
  UserDocument,
} from '../database/schemas';

type ErrorParams = Record<string, string | number | boolean>;

interface OptionalRequireOptions {
  required: false;
}

interface RequiredRequireOptions {
  required?: true;
  notFoundCode: ErrorCode;
  params?: ErrorParams;
  errorFactory?: (params?: ErrorParams) => Error;
}

interface RequireByIdOptions extends RequiredRequireOptions {
  invalidIdCode?: ErrorCode;
}

/**
 * Shared verification layer.
 *
 * Centralizes the validation/authorization logic that every service used to
 * re-implement inline. Service methods call these primitives at any point and
 * keep only domain logic. Generic primitives (`require`, `requireById`,
 * `authorize`, `assertUnique`) cover whole families of checks; the remaining
 * methods encode genuine business rules.
 */
@Injectable()
export class VerificationService {
  constructor(
    @InjectModel('User') private readonly userModel: Model<UserDocument>,
  ) {}

  // ---------------------------------------------------------------------------
  // Generic lookup / existence (one method for every entity and every field)
  // ---------------------------------------------------------------------------

  /** Finds a document by filter, returning null only when explicitly requested. */
  async require<T>(
    model: Model<T>,
    filter: QueryFilter<T>,
    options: OptionalRequireOptions,
  ): Promise<T | null>;
  async require<T>(
    model: Model<T>,
    filter: QueryFilter<T>,
    options: RequiredRequireOptions,
  ): Promise<T>;
  async require<T>(
    model: Model<T>,
    filter: QueryFilter<T>,
    options: OptionalRequireOptions | RequiredRequireOptions,
  ): Promise<T | null> {
    const doc = await model.findOne(filter).exec();
    if (!doc) {
      if (options.required === false) {
        return null;
      }
      throw options.errorFactory
        ? options.errorFactory(options.params)
        : new NotFoundAppException(options.notFoundCode, options.params);
    }
    return doc as T;
  }

  /**
   * Finds a document by `_id`, validating the ObjectId first.
   * `invalidIdCode` (when provided) is thrown for a malformed id.
   */
  async requireById<T>(
    model: Model<T>,
    id: string | Types.ObjectId,
    options: RequireByIdOptions,
  ): Promise<T> {
    if (options.invalidIdCode && !Types.ObjectId.isValid(id)) {
      throw new BadRequestAppException(options.invalidIdCode, {
        id: id.toString(),
      });
    }
    return this.require(model, { _id: id } as QueryFilter<T>, {
      ...options,
      params: { id: id.toString(), ...options.params },
    });
  }

  // ---------------------------------------------------------------------------
  // Generic authorization (role + town scope + read/write)
  // ---------------------------------------------------------------------------

  /**
   * Authorizes a user against optional required roles and an optional target town.
   * Mirrors `TownScopeGuard`: AP has full access; PC is scoped to its home town
   * (read-only elsewhere); MEMBER is read-only within its allow-list.
   */
  authorize(
    user: IAuthUser | undefined | null,
    opts: {
      roles?: UserRole[];
      townId?: string | Types.ObjectId | null;
      write?: boolean;
    } = {},
  ): void {
    if (!user) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    const { roles, townId, write } = opts;

    if (roles && roles.length > 0 && !roles.includes(user.role)) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }

    if (townId === undefined || townId === null || townId === '') {
      return;
    }

    const target = townId.toString();

    // Rule 1: AP has full access across all towns.
    if (user.role === UserRole.AP) {
      return;
    }

    // Rule 2: PC has full access to its home town, read-only elsewhere.
    const isHomeTown = String(user.homeTownId) === target;
    if (user.role === UserRole.PC) {
      if (isHomeTown) {
        return;
      }
      if (write) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      return;
    }

    // Rule 3: Invited JR Member — read-only within allow-list.
    if (!user.account?.hasAppAccess) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    if (write) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const allowedTowns = (user.account.allowedReadTownIds || []).map(String);
    if (!allowedTowns.includes(target)) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
  }

  // ---------------------------------------------------------------------------
  // Generic uniqueness
  // ---------------------------------------------------------------------------

  /** Throws `conflictCode` if any document matches `filter`. */
  async assertUnique<T>(
    model: Model<T>,
    filter: QueryFilter<T>,
    conflictCode: ErrorCode,
  ): Promise<void> {
    const existing = await model.findOne(filter).exec();
    if (existing) {
      throw new ConflictAppException(conflictCode);
    }
  }

  // ---------------------------------------------------------------------------
  // Domain-rule assertions
  // ---------------------------------------------------------------------------

  /** Counts active PCs for a town (max-2 quota + town counter updates). */
  async countActivePcs(townId: string | Types.ObjectId): Promise<number> {
    const objectId =
      typeof townId === 'string' ? new Types.ObjectId(townId) : townId;
    return this.userModel
      .countDocuments({
        homeTownId: objectId,
        isActivePC: true,
        role: UserRole.PC,
        'account.isAccessRevoked': { $ne: true },
      })
      .exec();
  }

  /** Enforces the max-2 active-PC quota for a town. */
  async assertPcQuota(townId: string | Types.ObjectId): Promise<void> {
    const currentActivePcs = await this.countActivePcs(townId);
    if (currentActivePcs >= 2) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }
  }

  /** Role-aware JR age eligibility (MEMBER/PC 18-30, AP over 30). */
  assertJrEligible(dateOfBirth: string | Date, role: UserRole): void {
    if (role === UserRole.MEMBER || role === UserRole.PC) {
      if (!isJrAgeEligible(dateOfBirth)) {
        throw new BadRequestAppException(ErrorCode.MEMBER_AGE_INELIGIBLE, {
          min: JR_AGE_RANGE.MIN,
          max: JR_AGE_RANGE.MAX,
        });
      }
    } else if (role === UserRole.AP) {
      const age = calculateAge(dateOfBirth);
      if (age <= JR_AGE_RANGE.MAX) {
        throw new BadRequestAppException(ErrorCode.MEMBER_AGE_INELIGIBLE);
      }
    }
  }

  /** Validates that a registration link is active, unexpired, and under quota. */
  assertLinkUsable(link: RegistrationLinkDocument): void {
    if (!link.isActive) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_INVALID);
    }
    if (DateUtil.isExpired(link.expiresAt)) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_EXPIRED);
    }
    if (link.maxUses && link.usageCount >= link.maxUses) {
      throw new GoneAppException(ErrorCode.INTAKE_LINK_USAGE_EXCEEDED);
    }
  }

  /** Account status guard. `requireAppAccess` also rejects missing app access. */
  assertAccountActive(
    user: { account?: { isAccessRevoked?: boolean; hasAppAccess?: boolean } },
    opts: { requireAppAccess?: boolean } = {},
  ): void {
    if (user.account?.isAccessRevoked) {
      throw new ForbiddenAppException(ErrorCode.AUTH_ACCOUNT_REVOKED);
    }
    if (opts.requireAppAccess && user.account?.hasAppAccess === false) {
      throw new ForbiddenAppException(ErrorCode.AUTH_NO_APP_ACCESS);
    }
  }

  /** Ensures a member submission is still awaiting review. */
  assertIntakePending(member: { intakeStatus?: string }): void {
    if (member.intakeStatus !== 'PENDING_REVIEW') {
      throw new BadRequestAppException(ErrorCode.INTAKE_INVALID_STATUS);
    }
  }

  /** Normalizes a phone number or throws `BAD_REQUEST` when empty. */
  sanitizePhone(raw: string): string {
    const sanitized = PhoneSanitizer.toInternationalDigits(raw);
    if (!sanitized) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }
    return sanitized;
  }
}
