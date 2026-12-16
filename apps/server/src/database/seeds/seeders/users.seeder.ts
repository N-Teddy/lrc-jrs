import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { type Connection, type Model, Types } from 'mongoose';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { MediaService } from '../../../modules/media/media.service';
import { NodemailerEmailChannel } from '../../../modules/notifications/channels/email/nodemailer.email.channel';
import type { MessageTemplate } from '../../../modules/notifications/channels/message-template.interface';
import { JifiHubWhatsAppChannel } from '../../../modules/notifications/channels/whatsapp/jifihub.whatsapp.channel';
import { CredentialService } from '../../../shared/token';
import { VerificationService } from '../../../shared/verification.service';
import {
  AccountStatus,
  PushDevice,
  TownTransfer,
  User,
  UserCredential,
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
    private readonly credentials: CredentialService,
    private readonly whatsApp: JifiHubWhatsAppChannel,
    private readonly email: NodemailerEmailChannel,
    private readonly mediaService: MediaService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly verify: VerificationService,
  ) {}

  /**
   * Seeds users using the User model, auto-generates credentials,
   * and emails users who have application access.
   */
  async seed(
    townMap: Map<string, Types.ObjectId>,
    options: {
      clean?: boolean;
      mode?: 'dev' | 'prod';
      users?: SeedUserData[];
    } = {},
  ): Promise<SeededUserSummary[]> {
    if (options.clean) {
      this.logger.warn('Cleaning existing users collection...');
      await this.userModel.deleteMany({}).exec();
      for (const name of [
        PushDevice.name,
        TownTransfer.name,
        UserCredential.name,
      ]) {
        await this.connection.model(name).deleteMany({}).exec();
      }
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
          userData.account.status !== AccountStatus.REVOKED &&
          userData.email,
      );

      const isTemporary =
        userData.isTemporaryPassword ??
        userData.account.status === AccountStatus.MUST_CHANGE_PASSWORD;

      const plainPassword = hasAppAccess
        ? (userData.password ??
          PasswordGeneratorUtil.generateTemporaryPassword())
        : '';

      const passwordHash = hasAppAccess
        ? await bcrypt.hash(plainPassword, 10)
        : undefined;
      const expiresAt = isTemporary
        ? DateUtil.addHours(
            DateUtil.now(),
            AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
          )
        : undefined;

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
        isTemporaryPassword: isTemporary,
        dateOfBirth: userData.dateOfBirth,
        isJr: userData.isJr,
        role: userData.role,
        homeTownId: townId,
        account: {
          status: userData.account.status,
          hasAppAccess: userData.account.hasAppAccess,
          allowedReadTownIds,
        },
      };

      const user = existing
        ? existing.set({
            ...payload,
            avatarUrl: existing.avatarUrl || avatarUrl,
          })
        : new this.userModel(payload);
      await user.save();
      if (passwordHash) {
        await this.credentials.save(user._id, passwordHash, expiresAt);
      } else {
        await this.credentials.remove(user._id);
      }

      // Send notification to users who have application access
      let emailSent = false;
      let whatsappSent = false;
      if (hasAppAccess && isTemporary) {
        const template: MessageTemplate = {
          type: 'temporary-password',
          data: {
            fullName: userData.fullName,
            tempPassword: plainPassword,
            expiresInHours: 48,
          },
        };
        // 1. WhatsApp Notification via JiFi Hub
        try {
          whatsappSent = await this.whatsApp.sendTemplate(
            sanitizedPhone,
            template,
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
          emailSent = await this.email.sendTemplate(userData.email, template);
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

    return summaries;
  }
}
