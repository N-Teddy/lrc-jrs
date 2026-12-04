import { PAGINATION } from '../constants/service.constant.js';

export interface PaginationInput {
  page?: number | string;
  limit?: number | string;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMetadata {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class PaginationUtil {
  static normalize(input: PaginationInput = {}): NormalizedPagination {
    const rawPage = Number(input.page);
    const rawLimit = Number(input.limit);
    const page = Number.isFinite(rawPage)
      ? Math.max(1, Math.trunc(rawPage))
      : PAGINATION.DEFAULT_PAGE;
    const limit = Number.isFinite(rawLimit)
      ? Math.min(PAGINATION.MAX_LIMIT, Math.max(1, Math.trunc(rawLimit)))
      : PAGINATION.DEFAULT_LIMIT;

    return { page, limit, skip: (page - 1) * limit };
  }

  static metadata(
    total: number,
    pagination: Pick<NormalizedPagination, 'page' | 'limit'>,
  ): PaginationMetadata {
    return {
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages: Math.ceil(total / pagination.limit) || 1,
    };
  }
}
