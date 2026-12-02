import { SuccessCode } from '../constants/success-codes.constant.js';
import type { PaginationMeta } from './api-response.interface.js';

export interface OperationResult<T> {
  data: T;
  successCode: SuccessCode;
  meta?: PaginationMeta;
}

export function operationResult<T>(
  data: T,
  successCode: SuccessCode,
  meta?: PaginationMeta,
): OperationResult<T> {
  return meta ? { data, successCode, meta } : { data, successCode };
}

const SUCCESS_CODES = new Set<string>(Object.values(SuccessCode));

export function isOperationResult(
  value: unknown,
): value is OperationResult<unknown> {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<OperationResult<unknown>>;
  return (
    'data' in candidate &&
    typeof candidate.successCode === 'string' &&
    SUCCESS_CODES.has(candidate.successCode)
  );
}
