import { test, expect } from '../fixtures';
import { messageByText, openFirstGroupChannel, sendText } from '../utils/actions';
import { SERVER_RESPONSE_TIMEOUT } from '../utils/constants';
import { appPath, runTag } from '../utils/env';
import * as platform from '../utils/platform';

test.describe('group channel — legacy modules', () => {
  test('loads older messages and sends one in the legacy Channel (CLNP-6835)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel({ seedMessage: null });
    await platform.seedMessages(channel.url, workerUser.userId, 40, '[legacy]');
    await openFirstGroupChannel(page, { userId: workerUser.userId, enableLegacyChannelModules: 'true' });
    const list = page.locator('.sendbird-conversation__messages-padding');
    await expect(list.getByText('[legacy] 40', { exact: true })).toBeInViewport({ timeout: SERVER_RESPONSE_TIMEOUT });

    await expect(async () => {
      await list.evaluate((el) => { el.scrollTop = 0; });
      await expect(list.getByText('[legacy] 1', { exact: true })).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: SERVER_RESPONSE_TIMEOUT });

    const text = `[legacy] sent ${Date.now()}`;
    await sendText(page, text);
    await expect(messageByText(page, text)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
  });

  test('hides the unread badge while a legacy ChannelList row is hovered (CLNP-9109)', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const unreadName = `[e2e] legacy-hover-unread-${runTag}`;
    const unreadCh = await createChannel({ name: unreadName, memberIds: [secondUser.userId] });
    await platform.sendMessage(unreadCh.url, secondUser.userId, `[legacy-hover] ${runTag}`);
    await createChannel({ name: `[e2e] legacy-hover-active-${runTag}`, memberIds: [secondUser.userId] });
    await page.goto(appPath('/group_channel', { userId: workerUser.userId, enableLegacyChannelModules: 'true' }));

    const row = page.locator('.sendbird-channel-preview').filter({ hasText: unreadName });
    const unreadCount = row.locator('.sendbird-channel-preview__content__lower__unread-message-count');
    await expect(unreadCount.locator('.sendbird-badge')).toBeVisible({ timeout: 20_000 });

    await row.hover();
    await expect(row.locator('.sendbird-channel-preview__action .sendbird-iconbutton')).toBeVisible();
    await expect(unreadCount).toBeHidden();

    await page.mouse.move(0, 0);
    await expect(unreadCount.locator('.sendbird-badge')).toBeVisible();
  });
});
