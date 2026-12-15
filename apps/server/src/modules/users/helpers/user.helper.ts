import {
  AUTH_LIFETIMES,
  type ITownTransfer,
  type IUser,
  UserRole,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { refId } from '../../../core/utils/ref-id.util';
import { toTownSummary } from '../../../core/utils/town-summary.util';
import type { UserDocument } from '../../../database/schemas';
import { isAccountRevoked } from '../../../shared/account-access.util';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserCredentialsIssuedEvent } from '../../notifications/events/user.events';
import { TransferLedgerService } from '../services/transfer-ledger.service';

@Injectable()
export class UserHelper {
  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly ledger: TransferLedgerService,
  ) {}

  /** The user as the API returns it, with the transfer history. */
  async present(doc: UserDocument): Promise<IUser> {
    const [user] = await this.presentMany([doc]);
    return user;
  }

  async presentMany(docs: UserDocument[]): Promise<IUser[]> {
    const history = await this.ledger.historyOf(docs.map(({ _id }) => _id));
    return docs.map((doc) =>
      this.mapUser(doc, history.get(doc._id.toString()) ?? []),
    );
  }

  private mapUser(doc: UserDocument, transferHistory: ITownTransfer[]): IUser {
    return {
      id: doc._id.toString(),
      fullName: doc.fullName,
      phoneNumber: doc.phoneNumber,
      email: doc.email,
      avatarUrl: doc.avatarUrl,
      gender: doc.gender,
      integrationDate: doc.integrationDate,
      isWhatsappVerified: doc.isWhatsappVerified,
      dateOfBirth: doc.dateOfBirth,
      isJr: doc.isJr,
      homeTownId: refId(doc.homeTownId),
      homeTown: toTownSummary(doc.homeTownId),
      role: doc.role,
      isActivePC: doc.role === UserRole.PC,
      isTemporaryPassword: doc.isTemporaryPassword,
      account: {
        hasAppAccess: doc.account?.hasAppAccess ?? true,
        isAccessRevoked: isAccountRevoked(doc),
        allowedReadTownIds: (doc.account?.allowedReadTownIds || []).map(String),
        invitedBy: doc.account?.invitedBy,
        invitedAt: doc.account?.invitedAt
          ? doc.account.invitedAt.toISOString()
          : undefined,
      },
      transferHistory,
      intakeStatus: doc.intakeStatus,
      registrationLinkId: doc.registrationLinkId?.toString(),
      intakeNote: doc.intakeNote,
      preferredLanguage: doc.preferredLanguage || 'fr',
      createdAt: doc.createdAt?.toISOString(),
      updatedAt: doc.updatedAt?.toISOString(),
    };
  }

  dispatchCredentialsIssued(
    userId: string,
    name: string,
    phone: string,
    email?: string,
    tempPassword?: string,
    language: 'fr' | 'en' = 'fr',
  ): void {
    if (!tempPassword) return;
    this.eventEmitter.emit(AppEvent.USER_CREDENTIALS_ISSUED, {
      userId,
      fullName: name,
      temporaryPassword: tempPassword,
      expiresInHours: AUTH_LIFETIMES.TEMPORARY_PASSWORD_HOURS,
      phoneNumber: phone,
      email,
      locale: language,
    } satisfies UserCredentialsIssuedEvent);
  }
}
