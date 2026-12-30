import { test as base, expect, Page } from '@playwright/test';
import { FIXED_NOW } from './constants';
import { MockBackend } from './mock-backend';
import type { WidgetEnv } from './defaults';

export interface OpenPageOptions {
  env?: Partial<WidgetEnv>;
  altHost?: boolean;
}

interface Fixtures {
  backend: MockBackend;
  openPage: (page: Page, name: string, options?: OpenPageOptions) => Promise<void>;
}

export const pageUrl = (backend: MockBackend, name: string, options: OpenPageOptions = {}): string => {
  const host = options.altHost ? `http://localhost:${backend.port}` : backend.origin;
  const query = options.env ? `?env=${encodeURIComponent(JSON.stringify(options.env))}` : '';
  return `${host}/${name}.html${query}`;
};

export const test = base.extend<Fixtures>({
  backend: async ({}, use) => {
    const backend = new MockBackend();
    await backend.start();
    await use(backend);
    await backend.stop();
  },

  page: async ({ page }, use) => {
    await page.clock.setFixedTime(new Date(FIXED_NOW));
    await use(page);
  },

  openPage: async ({ backend }, use) => {
    await use(async (page, name, options) => {
      await page.goto(pageUrl(backend, name, options));
    });
  },
});

export { expect };
