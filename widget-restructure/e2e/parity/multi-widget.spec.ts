import { test, expect } from '../support/fixtures';
import { CHAT_ID, SECOND_CHAT_ID } from '../support/constants';
import { expectContract } from '../support/contract';
import { advanceClock, launcher, messageLog, openChat, sendMessage, settle } from '../support/widget';

test.describe('several widgets on one page', () => {
  test('each widget runs its own chat, domain and storage', async ({ page, backend, openPage }) => {
    backend.chatIdQueue = [CHAT_ID, SECOND_CHAT_ID];
    await openPage(page, 'multi');

    const widgetA = page.locator('#byk-va');
    const widgetB = page.locator('#byk-va-b');
    await expect(launcher(widgetA)).toBeVisible();
    await expect(launcher(widgetB)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('two-launchers.png');

    await openChat(widgetA);
    await advanceClock(page, 10);
    await sendMessage(widgetA, 'Küsimus A');
    await expect(messageLog(widgetA)).toContainText('Tere! Kuidas saan aidata?');

    await openChat(widgetB);
    await advanceClock(page, 20);
    await sendMessage(widgetB, 'Küsimus B');
    await expect(messageLog(widgetB)).toContainText('Tere! Kuidas saan aidata?');

    const inits = backend.requestsTo('POST /chats/init').map((r) => r.body as { domain: string; message: { content: string } });
    expect(inits.map((b) => [b.message.content, b.domain])).toEqual([
      ['Küsimus A', 'https://widget.test/'],
      ['Küsimus B', 'https://second.widget.test/'],
    ]);

    await expect(messageLog(widgetA)).not.toContainText('Küsimus B');
    await expect(messageLog(widgetB)).not.toContainText('Küsimus A');

    const storage = await page.evaluate(() => ({
      a: localStorage.getItem('byk-va-cid::widget-a'),
      b: localStorage.getItem('byk-va-cid::widget-b'),
      plain: localStorage.getItem('byk-va-cid'),
    }));
    expect(storage).toEqual({ a: JSON.stringify(CHAT_ID), b: JSON.stringify(SECOND_CHAT_ID), plain: null });

    await settle(page);
    await expect(page).toHaveScreenshot('two-chats.png');
    await expectContract(backend, 'multi-widget');
  });
});
