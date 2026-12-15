import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { AccountStatus, type UserDocument } from '../../../database/schemas';
import { SecretType, TokenService } from '../../../shared/token';
import { UserHelper } from '../helpers/user.helper';

@Injectable()
export class TemporaryCredentialService {
  constructor(
    private readonly userHelper: UserHelper,
    private readonly tokens: TokenService,
  ) {}

  /**
   * Gives the user a fresh temporary password and app access, in memory only.
   * Save the user first, then call `send` with the returned password: a
   * password must never be sent for a change that was not stored.
   */
  async prepare(user: UserDocument): Promise<string> {
    const password = PasswordGeneratorUtil.generateTemporaryPassword();
    const hash = await this.tokens.hashSecret(password, SecretType.PASSWORD);
    user.passwordHash = hash;
    user.tempPasswordHash = hash;
    user.tempPasswordExpiresAt = DateUtil.addHours(
      DateUtil.now(),
      AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
    );
    user.isTemporaryPassword = true;
    user.account.hasAppAccess = true;
    user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;
    return password;
  }

  /** Delivers the password by WhatsApp and email. */
  send(user: UserDocument, password: string, language?: 'fr' | 'en'): void {
    this.userHelper.dispatchCredentialsIssued(
      user._id.toString(),
      user.fullName,
      user.phoneNumber,
      user.email,
      password,
      language || user.preferredLanguage || 'fr',
    );
  }
}
