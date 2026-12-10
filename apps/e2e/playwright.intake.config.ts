import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './intake',
  fullyParallel: true,
  workers: 2,
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  outputDir: './test-results/intake',
  use: {
    baseURL: 'http://localhost:5174',
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' },
    },
    {
      name: 'mobile-webkit',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'webkit' },
    },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174',
    cwd: '../intake',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
