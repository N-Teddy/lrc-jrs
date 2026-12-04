import { SetMetadata } from '@nestjs/common';
import type { AccessPolicy } from '../access/access-policy.types';

export const ACCESS_POLICY_KEY = 'accessPolicy';
export const Authorize = (policy: AccessPolicy) =>
  SetMetadata(ACCESS_POLICY_KEY, policy);
