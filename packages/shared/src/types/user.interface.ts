import type { UserRole } from '../constants/roles.constant.js';
import type { ITown } from './town.interface.js';

export interface ITownTransfer {
  fromTownId: string;
  toTownId: string;
  transferredAt: string;
  transferredBy: string;
  reason?: string;
}

export interface ITransferLedgerItem extends ITownTransfer {
  id: string;
  memberId: string;
  memberName: string;
  memberAvatar?: string;
  memberPhone: string;
  memberRole: string;
  memberIsJr?: boolean;
  memberCurrentTownId: string;
}

export interface ITransferMetrics {
  totalRelocations: number;
  inbound: number;
  outbound: number;
  transferredMembersCount: number;
}

export interface IPaginatedTransfersResponse {
  items: ITransferLedgerItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  metrics: ITransferMetrics;
}

export interface IUserAccount {
  hasAppAccess: boolean;
  isAccessRevoked: boolean;
  allowedReadTownIds: string[];
  invitedBy?: string;
  invitedAt?: string;
}

export type Gender = 'MALE' | 'FEMALE';

export interface IUser {
  id: string;
  fullName: string;
  phoneNumber: string;
  email?: string;
  avatarUrl?: string;
  gender?: Gender;
  dateOfBirth: string;
  isJr: boolean;
  homeTownId: string;
  homeTown?: ITown;
  role: UserRole;
  isActivePC: boolean;
  isWhatsappVerified?: boolean;
  isTemporaryPassword?: boolean;
  integrationDate?: string;
  account: IUserAccount;
  transferHistory: ITownTransfer[];
  intakeStatus?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  registrationLinkId?: string;
  intakeNote?: string;
  preferredLanguage?: 'fr' | 'en';
  createdAt?: string;
  updatedAt?: string;
}

export interface IAuthUser {
  id: string;
  fullName: string;
  phoneNumber: string;
  role: UserRole;
  homeTownId: string;
  isActivePC: boolean;
  account: IUserAccount;
  preferredLanguage?: 'fr' | 'en';
  email?: string;
  avatarUrl?: string;
  gender?: Gender;
}

export interface ILoginResponse {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  requiresPasswordChange?: boolean;
  setupToken?: string;
  user: IAuthUser;
}

export interface IForgotPasswordResponse {
  sent: boolean;
  channel?: string;
  maskedDestination?: string;
  expiresInMinutes?: number;
}

export interface IVerifyResetCodeResponse {
  valid: boolean;
  resetToken: string;
  expiresInMinutes: number;
}

export interface IResetPasswordResponse {
  success: boolean;
}

export interface IRefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface ICreateMemberDto {
  fullName: string;
  phoneNumber: string;
  email?: string;
  avatarUrl?: string;
  gender?: Gender;
  dateOfBirth: string;
  integrationDate?: string;
  homeTownId?: string;
  preferredLanguage?: 'fr' | 'en';
}

export interface IUpdateMemberDto {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  avatarUrl?: string;
  gender?: Gender;
  dateOfBirth?: string;
  integrationDate?: string;
  homeTownId?: string;
  preferredLanguage?: 'fr' | 'en';
  /** The actor's own password: needed when a PC changes another PC's contact. */
  currentPassword?: string;
}

export interface IUpdateMemberRoleDto {
  role: UserRole;
}

export interface IUpdateMemberAccessDto {
  hasAppAccess?: boolean;
  isAccessRevoked?: boolean;
  resendInvite?: boolean;
  allowedReadTownIds?: string[];
  preferredLanguage?: 'fr' | 'en';
}

export interface IChangeTownPcDto {
  townId: string;
  newPcUserId: string;
  outgoingPcUserId?: string;
  outgoingPcDisposition?: 'demote_to_member' | 'revoke_access';
}

export interface IMemberQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  townId?: string;
  townIds?: string;
  role?: UserRole;
  isJr?: boolean;
  hasAppAccess?: boolean;
  isAccessRevoked?: boolean;
  isTemporaryPassword?: boolean;
}

export interface IMemberStats {
  totalMembers: number;
  joinedThisQuarter: number;
  activeJrCount: number;
  activePcCount: number;
  appAccessCount: number;
  /** Pending intake reviews plus enabled, non-revoked accounts awaiting activation or first-time setup. */
  pendingActivationCount: number;
  activeAccountCount: number;
  pendingSetupCount: number;
  suspendedAccountCount: number;
}

export interface IPaginatedMembersResponse {
  items: IUser[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
