import { test, expect } from '../support/fixtures';
import { expectContract } from '../support/contract';
import {
  advanceClock,
  chatWindow,
  endChatFromHeader,
  LABELS,
  launcher,
  messageLog,
  openChat,
  sendMessage,
  settle,
} from '../support/widget';

test.describe('end the chat', () => {
  test('the end-user closes the chat from the header (feedback off)', async ({ page, backend, openPage }) => {
    await openPage(page, 'single');
    await openChat(page);
    await advanceClock(page, 10);
    await sendMessage(page, 'Tere');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');

    await advanceClock(page, 30);
    const modal = await endChatFromHeader(page);
    await settle(page);
    await expect(page).toHaveScreenshot('close-confirmation.png');

    await modal.getByRole('button', { name: LABELS.yesGotAnswer }).click();
    await chatWindow(page).getByRole('dialog').getByRole('button', { name: LABELS.close }).click();

    await expect(launcher(page)).toBeVisible();
    await expect.poll(() => backend.requestsTo('POST /chats/end').length).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('byk-va-cid'))).toBe('null');
    await expectContract(backend, 'end-chat');
  });
});
