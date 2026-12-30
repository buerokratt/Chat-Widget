import { test, expect } from '../support/fixtures';
import { expectContract } from '../support/contract';
import { pageUrl } from '../support/fixtures';
import { advanceClock, chatWindow, LABELS, launcher, messageLog, openChat, sendMessage, settle } from '../support/widget';

interface HostMessage {
  origin: string;
  data: { isOpened?: boolean; isFullScreen?: boolean };
}

const hostMessages = (page: import('@playwright/test').Page) =>
  page.evaluate(() => (window as unknown as { widgetMessages: HostMessage[] }).widgetMessages);

test.describe('iframe embed', () => {
  test('the widget in a cross-origin iframe tells the host page when to resize it', async ({ page, backend }) => {
    await page.goto(pageUrl(backend, 'iframe-host'));
    const frame = page.frameLocator('#byk-widget-iframe');
    const iframe = page.locator('#byk-widget-iframe');
    const widgetOrigin = `http://localhost:${backend.port}`;

    await expect.poll(() => hostMessages(page)).toContainEqual({
      origin: widgetOrigin,
      data: { isOpened: false, isFullScreen: false },
    });
    await expect(iframe).toHaveAttribute('width', '270');
    await expect(iframe).toHaveAttribute('height', '120');
    await expect(launcher(frame)).toBeVisible();

    await openChat(frame);
    await expect.poll(async () => (await hostMessages(page)).at(-1)).toEqual({
      origin: widgetOrigin,
      data: { isOpened: true, isFullScreen: false },
    });
    await expect(iframe).toHaveAttribute('width', '430');
    await expect(iframe).toHaveAttribute('height', '480');

    await advanceClock(page, 10);
    await sendMessage(frame, 'Tere iframe');
    await expect(messageLog(frame)).toContainText('Tere! Kuidas saan aidata?');
    await settle(page);
    await expect(page).toHaveScreenshot('iframe-open.png');

    await chatWindow(frame).getByRole('button', { name: 'Maksimeeri' }).click();
    await expect.poll(async () => (await hostMessages(page)).at(-1)?.data).toEqual({ isOpened: true, isFullScreen: true });
    await expect(iframe).toHaveAttribute('width', '1280');
    await expect(iframe).toHaveAttribute('height', '800');

    await chatWindow(frame).getByRole('button', { name: LABELS.minimize }).first().click();
    await expect.poll(async () => (await hostMessages(page)).at(-1)?.data).toEqual({ isOpened: false, isFullScreen: true });

    await expectContract(backend, 'iframe');
  });
});
