import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  API_BASE_URL: z.string().url().default('http://localhost:3100'),
  API_PREFIX: z.string().default('api'),
  API_HEALTH_URL: z.string().url().default('http://localhost:3100/health'),
  MOCK_BASE_URL: z.string().url().default('http://localhost:13000'),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  E2E_MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/lrc-jrs-e2e'),
  E2E_JWT_SECRET: z
    .string()
    .min(32)
    .refine(
      (secret) =>
        !/change-me|changeme|example|your_jwt_secret_key_here/i.test(secret),
      'Must not be a placeholder secret',
    ),
  E2E_SEED_PASSWORD: z.string().min(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables for @jrs/e2e:');
  console.error(parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;
