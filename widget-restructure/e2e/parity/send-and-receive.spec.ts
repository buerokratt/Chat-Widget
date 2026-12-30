import { test, expect } from '../support/fixtures';
import { CHAT_ID } from '../support/constants';
import { expectContract } from '../support/contract';
import { advanceClock, messageLog, openChat, sendMessage, settle } from '../support/widget';

test.describe('start a chat, send and receive', () => {
  test('first message starts the chat, later messages are added to it', async ({ page, backend, openPage }) => {
    await openPage(page, 'single');
    await openChat(page);

    await advanceClock(page, 10);
    await sendMessage(page, 'Tere, mul on küsimus');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');

    expect(backend.requestsTo('POST /chats/init')).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem('byk-va-cid'))).toBe(JSON.stringify(CHAT_ID));

    backend.autoReply = null;
    await advanceClock(page, 20);
    await sendMessage(page, 'Kuidas uuendada passi?');

    backend.pushMessage(CHAT_ID, {
      content: 'Passi saab uuendada iseteeninduses.',
      authorRole: 'backoffice-user',
      authorFirstName: 'Mari',
      authorLastName: 'Maasikas',
    });
    await expect(messageLog(page)).toContainText('Passi saab uuendada iseteeninduses.');

    const added = () =>
      backend
        .requestsTo('POST /chats/messages/add')
        .map((r) => (r.body as { message: { content?: string; event?: string } }).message)
        .map((m) => m.content || m.event);
    await expect.poll(added).toEqual(['Kuidas uuendada passi?', 'message-read']);

    await settle(page);
    await expect(page).toHaveScreenshot('conversation.png');
    await expectContract(backend, 'send-and-receive');
  });
});
