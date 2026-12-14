import type { IAuthUser, UserRole } from '@jrs/shared';

export type AccessAction = 'read' | 'write';
export type TownSource = 'param' | 'query' | 'body' | 'header';
export type TownResource = 'member' | 'activity' | 'registration-link';

export interface AccessPolicy {
  readonly roles?: readonly UserRole[];
  readonly action?: AccessAction;
  readonly town?: Readonly<{
    source: TownSource;
    key: string;
    allowMultiple?: boolean;
  }>;
  readonly resource?: Readonly<{ type: TownResource; param: string }>;
}

export interface AuthorizedTownScope {
  readonly action: AccessAction;
  readonly townId?: string;
  readonly townIds?: readonly string[];
  readonly allTowns?: boolean;
}

export interface AuthorizedRequest {
  user?: IAuthUser;
  method: string;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  accessScope?: AuthorizedTownScope;
}
