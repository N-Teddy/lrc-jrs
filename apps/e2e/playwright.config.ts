import { defineConfig } from '@playwright/test';
import { env } from './src/config/env';

/**
 * Environment handed to the @jrs/server process spawned by webServer.
 * Everything external is redirected to the in-process mock gateway
 * (src/mocks/server.mjs) or the dedicated E2E Mongo database.
 */
const serverEnv: Record<string, string> = {
  NODE_ENV: 'development',
  PORT: '3100',
  API_PREFIX: 'api',
  E2E_MODE: 'true',
  MONGODB_URI: env.E2E_MONGODB_URI,
  JWT_SECRET: env.E2E_JWT_SECRET,
  JWT_EXPIRATION: '1h',
  E2E_SEED_PASSWORD: env.E2E_SEED_PASSWORD,
  // SMTP -> mock gateway (built-in capture SMTP on :11025)
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: '11025',
  SMTP_SECURE: 'false',
  SMTP_USER: '',
  SMTP_PASS: '',
  SMTP_FROM: 'E2E <e2e@lrcjrs.test>',
  // WhatsApp/JiFiHub -> mock gateway
  WHATSAPP_API_BASE_URL: `${env.MOCK_BASE_URL}/whatsapp`,
  WHATSAPP_API_KEY: 'e2e-mock-key',
  WHATSAPP_DELIVERY_MODE: 'live',
  // Expo push -> mock gateway
  EXPO_PUSH_API_URL: `${env.MOCK_BASE_URL}/expo/push/send`,
  // Google Drive -> in-memory provider, no credentials needed
  GOOGLE_DRIVE_CLIENT_EMAIL: 'e2e@local.invalid',
  GOOGLE_DRIVE_PRIVATE_KEY: 'e2e-dummy-key',
  GOOGLE_DRIVE_ROOT_FOLDER_ID: 'e2e-root',
  MEDIA_DOCUMENT_PROVIDER: 'memory',
  UPLOAD_DIR: './uploads-e2e',
  APP_URL: env.API_BASE_URL,
};

export default defineConfig({
  testDir: './tests',
  globalSetup: './src/e2e/global-setup.ts',
  globalTeardown: './src/e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: {
    timeout: env.REQUEST_TIMEOUT_MS,
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: env.API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'api',
    },
  ],
  webServer: [
    {
      command: 'node src/mocks/server.mjs',
      url: `${env.MOCK_BASE_URL}/__health`,
      reuseExistingServer: !process.env.CI,
      timeout: 15_000,
    },
    {
      // Reseed the dedicated E2E database, build, then serve the API.
      command: 'pnpm seed:e2e && pnpm build && node dist/main',
      cwd: '../server',
      url: env.API_HEALTH_URL,
      env: serverEnv,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
    },
  ],
});
