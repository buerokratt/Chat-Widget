import { test, expect } from '../support/fixtures';
import { CHAT_ID } from '../support/constants';
import { expectContract } from '../support/contract';
import { advanceClock, chatWindow, LABELS, messageLog, openChat, sendMessage, settle } from '../support/widget';

test.describe('reload with an active chat', () => {
  test('the chat window comes back open with its messages', async ({ page, backend, openPage }) => {
    await openPage(page, 'single');
    await openChat(page);
    await advanceClock(page, 10);
    await sendMessage(page, 'Tere');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');
    await backend.waitForQuiet();

    backend.requests.length = 0;
    await advanceClock(page, 60);
    await page.reload();

    await expect(chatWindow(page)).toBeVisible();
    await expect(messageLog(page)).toContainText('Tere');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');
    expect(backend.requestsTo('POST /chats/init')).toHaveLength(0);
    await settle(page);
    await expect(page).toHaveScreenshot('restored-chat.png');
    await expectContract(backend, 'reload-active-chat');
  });

  test('a stored chat that ended meanwhile opens in its ended state', async ({ page, backend, openPage }) => {
    backend.seedChat(CHAT_ID, [{ content: 'Vana küsimus' }], 'ENDED');
    await page.addInitScript((chatId) => {
      if (!localStorage.getItem('byk-va-cid')) localStorage.setItem('byk-va-cid', JSON.stringify(chatId));
    }, CHAT_ID);

    await openPage(page, 'single');

    const window = chatWindow(page);
    await expect(window).toBeVisible();
    await expect(messageLog(page)).toContainText('Vana küsimus');
    await expect(window.getByRole('textbox', { name: LABELS.input })).toBeDisabled();
    await expect(window.getByRole('button', { name: LABELS.close })).toHaveCount(2);
    await expect(window.getByText('Laadi vestlus alla')).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('restored-ended-chat.png');

    expect(backend.requestsTo('POST /chats/end')).toHaveLength(0);
    await expectContract(backend, 'reload-ended-chat');
  });
});
