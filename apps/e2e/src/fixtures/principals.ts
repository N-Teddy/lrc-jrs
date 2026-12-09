import { env } from '../config/env';

/**
 * Registry of seeded principals created by `pnpm --filter @jrs/server seed:e2e`.
 * Identifiers/passwords must stay in sync with
 * apps/server/src/database/seeds/data/e2e-users.data.ts — both sides read
 * E2E_SEED_PASSWORD with the same default.
 */

export type PrincipalKey =
  | 'ap'
  | 'pcDla'
  | 'pcYde'
  | 'memberDla'
  | 'memberYdeNoAccess'
  | 'tempPassword';

export interface Principal {
  key: PrincipalKey;
  label: string;
  role: 'AP' | 'PC' | 'MEMBER';
  townCode: string;
  identifier: string;
  password: string;
  /** False when the account has hasAppAccess=false and cannot log in. */
  canLogin: boolean;
}

const password = env.E2E_SEED_PASSWORD;

export const PRINCIPALS: Record<PrincipalKey, Principal> = {
  ap: {
    key: 'ap',
    label: 'AP (global overseer, DLA)',
    role: 'AP',
    townCode: 'DLA',
    identifier: 'e2e.ap@lrcjrs.test',
    password,
    canLogin: true,
  },
  pcDla: {
    key: 'pcDla',
    label: 'PC (home town DLA)',
    role: 'PC',
    townCode: 'DLA',
    identifier: 'e2e.pc.dla@lrcjrs.test',
    password,
    canLogin: true,
  },
  pcYde: {
    key: 'pcYde',
    label: 'PC (home town YDE)',
    role: 'PC',
    townCode: 'YDE',
    identifier: 'e2e.pc.yde@lrcjrs.test',
    password,
    canLogin: true,
  },
  memberDla: {
    key: 'memberDla',
    label: 'MEMBER (DLA)',
    role: 'MEMBER',
    townCode: 'DLA',
    identifier: 'e2e.member.dla@lrcjrs.test',
    password,
    canLogin: true,
  },
  memberYdeNoAccess: {
    key: 'memberYdeNoAccess',
    label: 'MEMBER (YDE, no app access)',
    role: 'MEMBER',
    townCode: 'YDE',
    identifier: 'e2e.member.yde.noaccess@lrcjrs.test',
    password,
    canLogin: false,
  },
  tempPassword: {
    key: 'tempPassword',
    label: 'MEMBER (temporary password, must complete setup)',
    role: 'MEMBER',
    townCode: 'DLA',
    identifier: 'e2e.temp.dla@lrcjrs.test',
    password,
    canLogin: true,
  },
};

export function getPrincipal(key: PrincipalKey): Principal {
  return PRINCIPALS[key];
}

export const LOGIN_CAPABLE_PRINCIPALS = Object.values(PRINCIPALS).filter(
  (p) => p.canLogin,
);
