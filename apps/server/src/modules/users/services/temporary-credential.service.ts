import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { AccountStatus, type UserDocument } from '../../../database/schemas';
import { UserHelper } from '../helpers/user.helper';

@Injectable()
export class TemporaryCredentialService {
  constructor(private readonly userHelper: UserHelper) {}

  async issue(user: UserDocument, language?: 'fr' | 'en'): Promise<void> {
    const password = PasswordGeneratorUtil.generateTemporaryPassword();
    const hash = await bcrypt.hash(password, 10);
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
