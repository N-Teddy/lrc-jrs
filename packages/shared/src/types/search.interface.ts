export type GlobalSearchResultType =
  | 'MEMBER'
  | 'ACTIVITY'
  | 'INTAKE'
  | 'ATTENDANCE'
  | 'REPORT'
  | 'TOWN_TRANSFER';

export interface IGlobalSearchResult {
  id: string;
  type: GlobalSearchResultType;
  title: string;
  subtitle?: string;
  townId: string;
  entityId?: string;
  parentId?: string;
  subTab?: string;
  metadata?: Record<string, string | number | boolean | undefined>;
}

export interface IGlobalSearchGroup {
  type: GlobalSearchResultType;
  results: IGlobalSearchResult[];
  total: number;
}

export interface IGlobalSearchResponse {
  query: string;
  groups: IGlobalSearchGroup[];
  total: number;
}

export interface IGlobalSearchQueryDto {
  q: string;
  townId: string;
  limit?: number;
}
