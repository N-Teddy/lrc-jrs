import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model, Types } from 'mongoose';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { MediaService } from '../../../modules/media/media.service';
import { NodemailerEmailChannel } from '../../../modules/notifications/channels/email/nodemailer.email.channel';
import { JifiHubWhatsAppChannel } from '../../../modules/notifications/channels/whatsapp/jifihub.whatsapp.channel';
import {
  CredentialService,
  SecretType,
  TokenService,
} from '../../../shared/token';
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
  townCode: string;
  isTemporary: boolean;
  emailSent: boolean;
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
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
    private readonly whatsApp: JifiHubWhatsAppChannel,
    private readonly email: NodemailerEmailChannel,
    private readonly mediaService: MediaService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  /**
   * Creates or updates the seed users. Those who must choose a
   * new password get theirs by WhatsApp and email. Returns who can sign in.
   */
  async seed(
    townMap: Map<string, Types.ObjectId>,
    options: {
      clean?: boolean;
      production?: boolean;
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

    const usersToSeed: SeedUserData[] =
      options.users ??
      (options.production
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

      const existing = await this.userModel
        .findOne({ phoneNumber: sanitizedPhone })
        .exec();

      if (existing && options.production) {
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
      if (hasAppAccess) {
        await this.credentials.save(
          user._id,
          await this.tokens.hashSecret(plainPassword, SecretType.PASSWORD),
          expiresAt,
        );
      } else {
        await this.credentials.remove(user._id);
      }

      if (!hasAppAccess) {
        noAccessCount++;
        continue;
      }
      summaries.push({
        fullName: userData.fullName,
        role: userData.role,
        phoneNumber: sanitizedPhone,
        email: userData.email,
        townCode: userData.homeTownCode,
        isTemporary,
        emailSent:
          isTemporary &&
          (await this.sendTemporaryPassword(user, plainPassword)),
      });
    }

    if (noAccessCount > 0) {
      this.logger.log(`Seeded ${noAccessCount} members without app access.`);
    }

    return summaries;
  }

  /** Both channels log their own failures. Returns whether the email left. */
  private async sendTemporaryPassword(
    { fullName, phoneNumber, email }: UserDocument,
    tempPassword: string,
  ): Promise<boolean> {
    const template = {
      type: 'temporary-password' as const,
      data: {
        fullName,
        tempPassword,
        expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      },
    };
    await this.whatsApp.sendTemplate(phoneNumber, template);
    return email ? this.email.sendTemplate(email, template) : false;
  }
}
