import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Model, Types } from 'mongoose';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { MediaService } from '../../../modules/media/media.service';
import type { IEmailChannel } from '../../../modules/notifications/channels/email/email.channel.interface';
import { EMAIL_CHANNEL } from '../../../modules/notifications/channels/email/email.channel.interface';
import type { IWhatsAppChannel } from '../../../modules/notifications/channels/whatsapp/whatsapp.channel.interface';
import { WHATSAPP_CHANNEL } from '../../../modules/notifications/channels/whatsapp/whatsapp.channel.interface';
import { AccountPersistenceService } from '../../../modules/users/services/account-persistence.service';
import { VerificationService } from '../../../shared/verification.service';
import {
  AccountStatus,
  Town,
  type TownDocument,
  User,
  type UserDocument,
} from '../../schemas';
import { SEED_MEMBERS_NO_APP_ACCESS } from '../data/members-no-access.data';
import {
  SEED_ADMIN_USERS,
  SEED_MEMBER_USERS,
  SEED_PC_USERS,
  SEED_PROD_PC_USER,
  type SeedUserData,
} from '../data/users.data';

export interface SeededUserSummary {
  fullName: string;
  role: string;
  phoneNumber: string;
  email: string;
  password: string;
  townCode: string;
  hasAppAccess: boolean;
  emailSent: boolean;
  whatsappSent?: boolean;
  isTemporary?: boolean;
}

/**
 * Deterministically derives a gender from the full name so re-running the
 * seed assigns a stable gender to members that don't have one yet.
 */
function deriveSeedGender(fullName: string): 'MALE' | 'FEMALE' {
  let hash = 0;
  for (const ch of fullName) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return hash % 2 === 0 ? 'MALE' : 'FEMALE';
}

@Injectable()
export class UsersSeeder {
  private readonly logger = new Logger(UsersSeeder.name);

  constructor(
    private readonly usersService: AccountPersistenceService,
    @Inject(WHATSAPP_CHANNEL) private readonly whatsApp: IWhatsAppChannel,
    @Inject(EMAIL_CHANNEL) private readonly email: IEmailChannel,
    private readonly mediaService: MediaService,
    @InjectModel(Town.name) private readonly townModel: Model<TownDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly verify: VerificationService,
  ) {}

  /**
   * Seeds users using the existing UsersService, auto-generates credentials,
   * and emails users who have application access.
   */
  async seed(
    townMap: Map<string, Types.ObjectId>,
    options: {
      clean?: boolean;
      mode?: 'dev' | 'prod';
      defaultPassword?: string;
      users?: SeedUserData[];
    } = {},
  ): Promise<SeededUserSummary[]> {
    if (options.clean) {
      this.logger.warn(
        'Cleaning existing users collection via UsersService...',
      );
      await this.usersService.deleteAll();
    }

    const isProd = options.mode === 'prod';
    const usersToSeed: SeedUserData[] =
      options.users ??
      (isProd
        ? [SEED_PROD_PC_USER]
        : [
            ...SEED_ADMIN_USERS,
            ...SEED_PC_USERS,
            SEED_PROD_PC_USER,
            ...SEED_MEMBER_USERS,
            ...SEED_MEMBERS_NO_APP_ACCESS,
          ]);

    const summaries: SeededUserSummary[] = [];

    // Pre-calculate dummy password hash for members without app access to optimize speed
    const noAccessPasswordHash = await bcrypt.hash('NoAppAccessPass2026!', 10);

    let noAccessCount = 0;

    for (const userData of usersToSeed) {
      const townId = townMap.get(userData.homeTownCode);
      if (!townId) {
        this.logger.error(
          `Town not found for code '${userData.homeTownCode}'. Skipping user ${userData.fullName}.`,
        );
        continue;
      }

      const sanitizedPhone = PhoneSanitizer.toInternationalDigits(
        userData.phoneNumber,
      );

      const hasAppAccess = Boolean(
        userData.account.hasAppAccess &&
          !userData.account.isAccessRevoked &&
          userData.email,
      );

      const isTemporary =
        userData.isTemporaryPassword ??
        userData.account.status === AccountStatus.MUST_CHANGE_PASSWORD;

      let plainPassword = userData.password || options.defaultPassword;
      if (!plainPassword) {
        plainPassword = hasAppAccess
          ? PasswordGeneratorUtil.generateTemporaryPassword()
          : 'NoAppAccessPass2026!';
      }

      let passwordHash: string;
      let tempPasswordHash: string | undefined;
      let tempPasswordExpiresAt: Date | undefined;

      if (hasAppAccess) {
        if (isTemporary) {
          tempPasswordHash = await bcrypt.hash(plainPassword, 10);
          passwordHash = tempPasswordHash;
          tempPasswordExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48h validity
        } else {
          passwordHash = await bcrypt.hash(plainPassword, 10);
          tempPasswordHash = undefined;
          tempPasswordExpiresAt = undefined;
        }
      } else {
        passwordHash = noAccessPasswordHash;
        if (userData.password) {
          tempPasswordHash = await bcrypt.hash(userData.password, 10);
          tempPasswordExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        }
      }

      // Map allowed read town codes to object IDs
      const allowedReadTownIds = (userData.account.allowedReadTownCodes || [])
        .map((code) => townMap.get(code)?.toString())
        .filter((id): id is string => Boolean(id));

      const existing = await this.verify.require(
        this.userModel,
        { phoneNumber: sanitizedPhone },
        { required: false },
      );

      if (existing && isProd) {
        this.logger.warn(
          `Production seed account ${PhoneSanitizer.maskPhoneNumber(sanitizedPhone)} already exists; leaving its credentials and profile unchanged.`,
        );
        continue;
      }

      // Prefer explicit seed data, then the user's existing gender, then a
      // deterministic fallback so every seeded member ends up with a gender.
      const gender =
        userData.gender ??
        existing?.gender ??
        deriveSeedGender(userData.fullName);

      let avatarUrl = userData.avatarUrl;
      if (!avatarUrl) {
        try {
          avatarUrl = await this.mediaService.generateAndSaveDefaultAvatar(
            userData.fullName,
            sanitizedPhone,
            gender,
          );
        } catch (avatarErr) {
          this.logger.warn(
            `Could not generate avatar for ${userData.fullName}: ${avatarErr}`,
          );
        }
      }

      const payload: Record<string, unknown> = {
        fullName: userData.fullName,
        phoneNumber: sanitizedPhone,
        email: userData.email.toLowerCase().trim(),
        avatarUrl,
        gender,
        passwordHash,
        tempPasswordHash,
        tempPasswordExpiresAt,
        isTemporaryPassword: isTemporary,
        dateOfBirth: userData.dateOfBirth,
        isJr: userData.isJr,
        role: userData.role,
        isActivePC: userData.isActivePC,
        homeTownId: townId,
        account: {
          status: userData.account.status,
          hasAppAccess: userData.account.hasAppAccess,
          isAccessRevoked: userData.account.isAccessRevoked ?? false,
          allowedReadTownIds,
        },
      };

      if (existing) {
        const updatePayload = {
          ...payload,
          avatarUrl: existing.avatarUrl || avatarUrl,
        };
        if (!isTemporary) {
          await this.usersService.update(existing._id, {
            ...updatePayload,
            $unset: { tempPasswordHash: 1, tempPasswordExpiresAt: 1 },
          } as any);
        } else {
          await this.usersService.update(existing._id, updatePayload as any);
        }
      } else {
        await this.usersService.create(payload as any);
      }

      // Send notification to users who have application access
      let emailSent = false;
      let whatsappSent = false;
      if (hasAppAccess && isTemporary) {
        // 1. WhatsApp Notification via JiFi Hub
        try {
          whatsappSent = await this.whatsApp.sendTemporaryPassword(
            sanitizedPhone,
            {
              fullName: userData.fullName,
              tempPassword: plainPassword,
              expiresInHours: 48,
            },
          );
          if (whatsappSent) {
            this.logger.log(
              `📲 Sent temporary password via WhatsApp to ${PhoneSanitizer.maskPhoneNumber(sanitizedPhone)}`,
            );
          }
        } catch (waErr) {
          this.logger.warn(
            `Could not dispatch WhatsApp to ${sanitizedPhone}: ${waErr}`,
          );
        }

        // 2. Email Notification via SMTP
        try {
          emailSent = await this.email.sendTemporaryPassword(userData.email, {
            fullName: userData.fullName,
            tempPassword: plainPassword,
            expiresInHours: 48,
          });
          if (emailSent) {
            this.logger.log(
              `📧 Sent temporary password email to ${userData.email}`,
            );
          }
        } catch (emailErr) {
          this.logger.warn(
            `Could not dispatch email to ${userData.email}: ${emailErr}`,
          );
        }
      }

      if (hasAppAccess) {
        summaries.push({
          fullName: userData.fullName,
          role: userData.role,
          phoneNumber: sanitizedPhone,
          email: userData.email,
          password: plainPassword,
          townCode: userData.homeTownCode,
          hasAppAccess: true,
          emailSent,
          whatsappSent,
          isTemporary,
        });
      } else {
        noAccessCount++;
      }
    }

    if (noAccessCount > 0) {
      this.logger.log(
        `👥 Successfully seeded ${noAccessCount} standard JR members without application access across towns.`,
      );
    }

    // Refresh activePcCount on each town using UsersService
    for (const [code, townId] of townMap.entries()) {
      const count = await this.verify.countActivePcs(townId);
      await this.townModel.findByIdAndUpdate(townId, { activePcCount: count });
      this.logger.log(`Updated active PC count for town ${code}: ${count}`);
    }

    return summaries;
  }
}
