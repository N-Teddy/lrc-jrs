import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { QueryFilter } from 'mongoose';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import { AccountStatus, UserDocument } from '../../../database/schemas';
import { isAccountRevoked } from '../../../shared/account-access.util';

@Injectable()
export class AuthHelper {
  formatUserResponse(user: UserDocument) {
    return {
      id: user.id || user._id.toString(),
      fullName: user.fullName,
      phoneNumber: user.phoneNumber,
      email: user.email,
      role: user.role,
      homeTownId: user.homeTownId.toString(),
      isActivePC: user.role === UserRole.PC,
      avatarUrl: user.avatarUrl,
      gender: user.gender,
      preferredLanguage: user.preferredLanguage || 'fr',
      account: {
        status: user.account?.status || AccountStatus.ACTIVE,
        hasAppAccess: user.account?.hasAppAccess ?? true,
        isAccessRevoked: isAccountRevoked(user),
        allowedReadTownIds: user.account?.allowedReadTownIds || [],
      },
    };
  }

  /** One spelling per identifier: lower-case email or international digits. */
  identifierKey(identifier: string): string {
    const normalized = identifier.trim();
    return normalized.includes('@')
      ? normalized.toLowerCase()
      : PhoneSanitizer.toInternationalDigits(normalized);
  }

  userIdentifierFilter(identifier: string): QueryFilter<UserDocument> {
    const normalized = identifier.trim();
    return normalized.includes('@')
      ? { email: normalized.toLowerCase() }
      : {
          phoneNumber: PhoneSanitizer.toInternationalDigits(normalized),
        };
  }
}
