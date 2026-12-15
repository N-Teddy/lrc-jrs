import { ErrorCode } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Types } from 'mongoose';
import { UnauthorizedAppException } from '../../../core/exceptions/app.exception';
import { assertStrongPassword } from '../../../core/utils/password-policy.util';
import type { UserDocument } from '../../../database/schemas';
import {
  CredentialService,
  SecretType,
  TokenService,
} from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { AppEvent } from '../../notifications/events/app.events';
import type { AuthPasswordChangedEvent } from '../../notifications/events/auth.events';
import { MemberAccountService } from '../../users/services/member-account.service';
import { SessionRevocationService } from '../../users/services/session-revocation.service';

interface PasswordChangeOptions {
  /** First setup: refused when the person already chose a password. */
  onlyIfTemporary?: boolean;
  /** Saves related records in the same transaction. */
  alongside?: () => Promise<unknown>;
}

@Injectable()
export class PasswordChangeService {
  constructor(
    private readonly tokens: TokenService,
    private readonly credentials: CredentialService,
    private readonly accounts: MemberAccountService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly unitOfWork: UnitOfWork,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /** Stores the new password, ends every session and tells the person. */
  async apply(
    userId: Types.ObjectId,
    newPassword: string,
    { onlyIfTemporary, alongside }: PasswordChangeOptions = {},
  ): Promise<UserDocument> {
    assertStrongPassword(newPassword);
    const hash = await this.tokens.hashSecret(newPassword, SecretType.PASSWORD);
    const id = userId.toString();

    const user = await this.unitOfWork.run(async () => {
      await alongside?.();
      const updated = await this.accounts.passwordChosen(userId, {
        onlyIfTemporary,
      });
      if (!updated) {
        throw new UnauthorizedAppException(
          onlyIfTemporary
            ? ErrorCode.AUTH_INVALID_TOKEN
            : ErrorCode.AUTH_USER_NOT_FOUND,
        );
      }
      await this.credentials.save(userId, hash);
      await this.sessionRevocation.revokeStored(id);
      return updated;
    });
    this.sessionRevocation.closeLive(id);

    this.eventEmitter.emit(AppEvent.AUTH_PASSWORD_CHANGED, {
      userId: id,
    } satisfies AuthPasswordChangedEvent);
    return user;
  }
}
