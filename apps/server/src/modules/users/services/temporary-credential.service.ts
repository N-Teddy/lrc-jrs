import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import type { Types } from 'mongoose';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { AccountStatus, type UserDocument } from '../../../database/schemas';
import {
  CredentialService,
  SecretType,
  TokenService,
} from '../../../shared/token';
import { UserHelper } from '../helpers/user.helper';

export interface TemporaryPassword {
  password: string;
  hash: string;
  expiresAt: Date;
}

/**
 * Use in this order: `prepare`, then `store` in the transaction that saves
 * the user, then `send`. A password must never be sent for a change that was
 * not stored.
 */
@Injectable()
export class TemporaryCredentialService {
  constructor(
    private readonly userHelper: UserHelper,
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
  ) {}

  /** Makes a new password and gives the user app access, in memory only. */
  async prepare(user: UserDocument): Promise<TemporaryPassword> {
    const password = PasswordGeneratorUtil.generateTemporaryPassword();
    const hash = await this.tokens.hashSecret(password, SecretType.PASSWORD);
    user.isTemporaryPassword = true;
    user.account.hasAppAccess = true;
    user.account.status = AccountStatus.MUST_CHANGE_PASSWORD;
    return {
      password,
      hash,
      expiresAt: DateUtil.addHours(
        DateUtil.now(),
        AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      ),
    };
  }

  store(
    userId: Types.ObjectId,
    { hash, expiresAt }: TemporaryPassword,
  ): Promise<void> {
    return this.credentials.save(userId, hash, expiresAt);
  }

  /** Delivers the password by WhatsApp and email. */
  send(user: UserDocument, { password }: TemporaryPassword): void {
    this.userHelper.dispatchCredentialsIssued(
      user._id.toString(),
      user.fullName,
      user.phoneNumber,
      user.email,
      password,
      user.preferredLanguage || 'fr',
    );
  }
}
