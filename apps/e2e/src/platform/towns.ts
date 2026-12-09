import type { APIRequestContext } from '@playwright/test';
import { apiPath } from './api-client';
import { expectSuccessResponse } from './assertions';

export interface TownRef {
  id: string;
  name: string;
  code: string;
  activePcCount?: number;
}

/** GET /api/towns is public. Returns the town list in a tolerant shape. */
export async function listTowns(api: APIRequestContext): Promise<TownRef[]> {
  const response = await api.get(apiPath('/towns'));
  const body = await expectSuccessResponse(response);
  const data = body.data;
  if (Array.isArray(data)) return data as TownRef[];
  if (Array.isArray(data?.items)) return data.items as TownRef[];
  return [];
}

export async function findTownByCode(
  api: APIRequestContext,
  code: string,
): Promise<TownRef | undefined> {
  const towns = await listTowns(api);
  return towns.find((town) => town.code === code.toUpperCase());
}

/** Convenience: resolve a town id by code, throwing when absent. */
export async function requireTownByCode(
  api: APIRequestContext,
  code: string,
): Promise<TownRef> {
  const town = await findTownByCode(api, code);
  if (!town) {
    throw new Error(`Town with code ${code} not found — was seed:e2e run?`);
  }
  return town;
}
