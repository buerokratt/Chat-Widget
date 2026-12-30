import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',

  updateSnapshots: process.env.CI ? 'none' : 'missing',

  snapshotPathTemplate: '{testDir}/contract/{arg}{ext}',

  expect: {
    toHaveScreenshot: {
      pathTemplate: '{testDir}/screenshots/{testFileName}/{arg}-{platform}{ext}',
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.002,
    },
  },

  use: {
    locale: 'et-EE',
    timezoneId: 'Europe/Tallinn',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
});
