import { expect, FrameLocator, Locator, Page } from '@playwright/test';
import { FIXED_NOW } from './constants';

type Scope = Page | FrameLocator | Locator;

export const LABELS = {
  openChat: 'Ava vestlus',
  chatWindow: 'Bürokratt vestlus',
  input: 'Sisesta tekst',
  send: 'Saada',
  minimize: 'Minimeeri',
  close: 'Sulge',
  closeQuestion: 'Kas soovite vestluse sulgeda?',
  yesGotAnswer: 'Jah, sain vastuse',
  confirm: 'Kinnita',
  feedbackThanks: 'Aitäh tagasiside eest!',
} as const;

export const launcher = (scope: Scope): Locator => scope.getByRole('button', { name: LABELS.openChat });

export const chatWindow = (scope: Scope): Locator =>
  scope.getByRole('dialog', { name: LABELS.chatWindow });

export const messageLog = (scope: Scope): Locator => chatWindow(scope).getByRole('log');

export const openChat = async (scope: Scope): Promise<Locator> => {
  await launcher(scope).click();
  const window = chatWindow(scope);
  await expect(window).toBeVisible();
  return window;
};

export const sendMessage = async (scope: Scope, text: string): Promise<void> => {
  const window = chatWindow(scope);
  await window.getByRole('textbox', { name: LABELS.input }).fill(text);
  await window.getByRole('button', { name: LABELS.send }).first().click();
  await expect(messageLog(scope)).toContainText(text);
};

export const endChatFromHeader = async (scope: Scope): Promise<Locator> => {
  const window = chatWindow(scope);
  await window.getByRole('button', { name: LABELS.close }).first().click();
  const modal = window.getByRole('dialog').filter({ hasText: LABELS.closeQuestion });
  await expect(modal).toBeVisible();
  return modal;
};

export const advanceClock = async (page: Page, seconds: number): Promise<void> => {
  await page.clock.setFixedTime(new Date(Date.parse(FIXED_NOW) + seconds * 1000));
};

export const settle = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((image) => !image.complete)
        .map(
          (image) =>
            new Promise((done) => {
              image.addEventListener('load', done, { once: true });
              image.addEventListener('error', done, { once: true });
            }),
        ),
    );
  });
};
