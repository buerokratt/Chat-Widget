import { test, expect } from '../support/fixtures';
import { expectContract } from '../support/contract';
import { chatWindow, LABELS, launcher, messageLog, openChat, settle } from '../support/widget';

test.describe('open the widget', () => {
  test('shows the launcher, opens on click with the greeting, minimises back', async ({ page, backend, openPage }) => {
    await openPage(page, 'single');

    await expect(launcher(page)).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot('launcher.png');

    await openChat(page);
    await expect(messageLog(page)).toContainText('Tere! Olen Bürokratt. Kuidas saan aidata?');
    await settle(page);
    await expect(page).toHaveScreenshot('chat-open-greeting.png');

    await chatWindow(page).getByRole('button', { name: LABELS.minimize }).first().click();
    await expect(chatWindow(page)).toBeHidden();
    await expect(launcher(page)).toBeVisible();

    expect(backend.requestsTo('POST /chats/init')).toHaveLength(0);
    await expectContract(backend, 'open');
  });

  test('stays hidden when Bürokratt is not active', async ({ page, backend, openPage }) => {
    backend.widgetConfig.isBurokrattActive = 'false';
    await openPage(page, 'single');

    await expect.poll(() => backend.requestsTo('GET /chats/config/widget').length).toBeGreaterThan(0);
    await backend.waitForQuiet();
    await expect(launcher(page)).toHaveCount(0);
    await expectContract(backend, 'inactive');
  });

  test('stays hidden outside office hours', async ({ page, backend, openPage }) => {
    await openPage(page, 'single', {
      env: { OFFICE_HOURS: { TIMEZONE: 'Europe/Tallinn', BEGIN: 9, END: 17, DAYS: [7] } },
    });

    await expect.poll(() => backend.requestsTo('GET /chats/config/widget').length).toBeGreaterThan(0);
    await backend.waitForQuiet();
    await expect(launcher(page)).toHaveCount(0);
    await expectContract(backend, 'outside-office-hours');
  });
});
