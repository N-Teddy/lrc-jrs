import { UserRole } from '@jrs/shared';
import { AccountStatus } from '../../schemas';
import type { SeedUserData } from './users.data';

/**
 * Deterministic fixtures for the black-box E2E suite (apps/e2e).
 *
 * All users share the required E2E_SEED_PASSWORD environment variable.
 * The same env var must be set for both `seed:e2e` and the API server
 * started by Playwright so tests can log in with these credentials.
 */
export const E2E_SEED_PASSWORD = process.env.E2E_SEED_PASSWORD;
if (!E2E_SEED_PASSWORD) {
  throw new Error('E2E_SEED_PASSWORD must be set to seed E2E users.');
}

const e2ePassword = E2E_SEED_PASSWORD;
const avatarUrl = 'https://e2e.local/avatars/default.png';

const baseAccount = {
  hasAppAccess: true,
  isAccessRevoked: false,
  allowedReadTownCodes: [] as string[],
};

export const SEED_E2E_AP: SeedUserData = {
  fullName: 'E2E Animateur Principal',
  phoneNumber: '+237679000001',
  email: 'e2e.ap@lrcjrs.test',
  dateOfBirth: '1988-01-15',
  isJr: false,
  role: UserRole.AP,
  isActivePC: false,
  homeTownCode: 'DLA',
  password: e2ePassword,
  isTemporaryPassword: false,
  gender: 'MALE',
  avatarUrl,
  account: {
    status: AccountStatus.ACTIVE,
    ...baseAccount,
  },
};

export const SEED_E2E_PC_DLA: SeedUserData = {
  fullName: 'E2E PC Douala',
  phoneNumber: '+237679000002',
  email: 'e2e.pc.dla@lrcjrs.test',
  dateOfBirth: '2001-04-10',
  isJr: true,
  role: UserRole.PC,
  isActivePC: true,
  homeTownCode: 'DLA',
  password: e2ePassword,
  isTemporaryPassword: false,
  gender: 'MALE',
  avatarUrl,
  account: {
    status: AccountStatus.ACTIVE,
    ...baseAccount,
  },
};

export const SEED_E2E_PC_YDE: SeedUserData = {
  fullName: 'E2E PC Yaounde',
  phoneNumber: '+237679000003',
  email: 'e2e.pc.yde@lrcjrs.test',
  dateOfBirth: '2000-08-22',
  isJr: true,
  role: UserRole.PC,
  isActivePC: true,
  homeTownCode: 'YDE',
  password: e2ePassword,
  isTemporaryPassword: false,
  gender: 'FEMALE',
  avatarUrl,
  account: {
    status: AccountStatus.ACTIVE,
    ...baseAccount,
  },
};

export const SEED_E2E_MEMBER_DLA: SeedUserData = {
  fullName: 'E2E Member Douala',
  phoneNumber: '+237679000004',
  email: 'e2e.member.dla@lrcjrs.test',
  dateOfBirth: '2003-06-15',
  isJr: true,
  role: UserRole.MEMBER,
  isActivePC: false,
  homeTownCode: 'DLA',
  password: e2ePassword,
  isTemporaryPassword: false,
  gender: 'FEMALE',
  avatarUrl,
  account: {
    status: AccountStatus.ACTIVE,
    ...baseAccount,
  },
};

export const SEED_E2E_MEMBER_YDE_NO_ACCESS: SeedUserData = {
  fullName: 'E2E Member Yaounde No Access',
  phoneNumber: '+237679000005',
  email: 'e2e.member.yde.noaccess@lrcjrs.test',
  dateOfBirth: '2004-02-01',
  isJr: true,
  role: UserRole.MEMBER,
  isActivePC: false,
  homeTownCode: 'YDE',
  password: e2ePassword,
  isTemporaryPassword: false,
  gender: 'MALE',
  avatarUrl,
  account: {
    status: AccountStatus.ACTIVE,
    hasAppAccess: false,
    isAccessRevoked: false,
    allowedReadTownCodes: [],
  },
};

export const SEED_E2E_TEMP_PASSWORD: SeedUserData = {
  fullName: 'E2E Temp Password Member',
  phoneNumber: '+237679000006',
  email: 'e2e.temp.dla@lrcjrs.test',
  dateOfBirth: '2002-11-30',
  isJr: true,
  role: UserRole.MEMBER,
  isActivePC: false,
  homeTownCode: 'DLA',
  password: e2ePassword,
  isTemporaryPassword: true,
  gender: 'MALE',
  avatarUrl,
  account: {
    status: AccountStatus.MUST_CHANGE_PASSWORD,
    ...baseAccount,
  },
};

export const SEED_E2E_USERS: SeedUserData[] = [
  SEED_E2E_AP,
  SEED_E2E_PC_DLA,
  SEED_E2E_PC_YDE,
  SEED_E2E_MEMBER_DLA,
  SEED_E2E_MEMBER_YDE_NO_ACCESS,
  SEED_E2E_TEMP_PASSWORD,
];
