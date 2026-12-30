import { test, expect } from '../support/fixtures';
import { CHAT_ID } from '../support/constants';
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

test.describe('feedback', () => {
  test.beforeEach(({ backend }) => {
    backend.widgetConfig.feedbackActive = 'true';
    backend.widgetConfig.feedbackQuestion = 'Kuidas jäite vestlusega rahule?';
  });

  test('the end-user rates the chat while closing it', async ({ page, backend, openPage }) => {
    await openPage(page, 'single');
    await openChat(page);
    await advanceClock(page, 10);
    await sendMessage(page, 'Tere');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');

    await advanceClock(page, 30);
    const modal = await endChatFromHeader(page);
    await modal.getByRole('button', { name: LABELS.yesGotAnswer }).click();

    const rating = chatWindow(page).getByRole('dialog').filter({ hasText: 'Kuidas jäite vestlusega rahule?' });
    await expect(rating).toBeVisible();
    await rating.getByRole('button', { name: '8', exact: true }).click();
    await settle(page);
    await expect(page).toHaveScreenshot('rating-on-close.png');

    await rating.getByRole('button', { name: LABELS.confirm }).click();
    await expect(launcher(page)).toBeVisible();

    await expect.poll(() => backend.requestsTo('POST /chats/end').length).toBe(1);
    expect(backend.requestsTo('POST /chats/feedbacks/rating')).toHaveLength(1);
    expect(backend.requestsTo('POST /chats/feedbacks/text')).toHaveLength(0);
    await expectContract(backend, 'feedback-on-close');
  });

  test('a customer support agent ends the chat, the end-user rates it in the chat window', async ({
    page,
    backend,
    openPage,
  }) => {
    await openPage(page, 'single');
    await openChat(page);
    await advanceClock(page, 10);
    await sendMessage(page, 'Tere');
    await expect(messageLog(page)).toContainText('Tere! Kuidas saan aidata?');

    backend.chats.get(CHAT_ID)!.status = 'ENDED';
    backend.pushMessage(CHAT_ID, { event: 'ACCEPTED', content: '', authorRole: 'backoffice-user' });

    const window = chatWindow(page);
    await expect(window.getByText('Kuidas jäite vestlusega rahule?')).toBeVisible();
    await advanceClock(page, 40);
    await window.getByRole('button', { name: '8', exact: true }).click();
    await settle(page);
    await expect(page).toHaveScreenshot('rating-after-csa-end.png');

    await window.getByRole('button', { name: LABELS.send }).last().click();
    await expect(window.getByRole('heading', { name: LABELS.feedbackThanks })).toBeVisible();

    expect(backend.requestsTo('POST /chats/feedbacks/rating')).toHaveLength(1);
    expect(backend.requestsTo('POST /chats/end')).toHaveLength(0);
    await expectContract(backend, 'feedback-after-csa-end');
  });
});
