import { AUTH_LIFETIMES, DateUtil } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PasswordGeneratorUtil } from '../../../core/utils/password-generator.util';
import { AccountStatus, type UserDocument } from '../../../database/schemas';
import {
  CredentialService,
  SecretType,
  TokenService,
} from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserCredentialsIssuedEvent } from '../../notifications/events/user.events';

export interface TemporaryPassword {
  password: string;
  hash: string;
  expiresAt: Date;
}

/** Call `prepare`, then `issue` in the transaction that saves the user. */
@Injectable()
export class TemporaryCredentialService {
  constructor(
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
    private readonly unitOfWork: UnitOfWork,
    private readonly events: EventEmitter2,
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

  /**
   * Stores the password, and delivers it by WhatsApp and email once everything
   * is saved. It is never sent for a change that was not stored.
   */
  async issue(
    user: UserDocument,
    { password, hash, expiresAt }: TemporaryPassword,
  ): Promise<void> {
    await this.credentials.save(user._id, hash, expiresAt);
    this.unitOfWork.afterCommit(() =>
      this.events.emit(AppEvent.USER_CREDENTIALS_ISSUED, {
        userId: user._id.toString(),
        fullName: user.fullName,
        temporaryPassword: password,
        expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
        phoneNumber: user.phoneNumber,
        email: user.email,
        locale: user.preferredLanguage || 'fr',
      } satisfies UserCredentialsIssuedEvent),
    );
  }
}
