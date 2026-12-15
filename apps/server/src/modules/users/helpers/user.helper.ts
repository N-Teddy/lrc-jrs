import { AUTH_LIFETIMES, type IUser, UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Types } from 'mongoose';
import type { UserDocument } from '../../../database/schemas';
import { isAccountRevoked } from '../../../shared/account-access.util';
import { AppEvent } from '../../notifications/events/app.events';
import type { UserCredentialsIssuedEvent } from '../../notifications/events/user.events';

@Injectable()
export class UserHelper {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  mapUser(doc: UserDocument): IUser {
    const rawTown = doc.homeTownId as unknown;
    const hasPopulatedTown =
      rawTown &&
      typeof rawTown === 'object' &&
      'name' in (rawTown as Record<string, unknown>);

    const townObj = hasPopulatedTown
      ? (rawTown as { _id: Types.ObjectId; name: string; code: string })
      : undefined;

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
      homeTownId: townObj
        ? townObj._id.toString()
        : doc.homeTownId?.toString() || '',
      homeTown: townObj
        ? {
            id: townObj._id.toString(),
            name: townObj.name,
            code: townObj.code,
            activePcCount: 0,
          }
        : undefined,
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
      transferHistory: (doc.transferHistory || []).map((t: any) => ({
        fromTownId: t.fromTownId,
        toTownId: t.toTownId,
        transferredAt: t.transferredAt,
        transferredBy: t.transferredBy,
        reason: t.reason,
      })),
      intakeStatus: (doc as any).intakeStatus,
      registrationLinkId: (doc as any).registrationLinkId?.toString(),
      intakeNote: (doc as any).intakeNote,
      preferredLanguage: doc.preferredLanguage || 'fr',
      createdAt: (doc as any).createdAt?.toISOString(),
      updatedAt: (doc as any).updatedAt?.toISOString(),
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
