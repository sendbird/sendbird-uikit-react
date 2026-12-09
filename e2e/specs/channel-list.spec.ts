import { expect } from '@playwright/test';
import { test } from '../fixtures';
import { appPath, runTag } from '../utils/env';
import * as platform from '../utils/platform';

const UNREAD_COUNT = '.sendbird-channel-preview__content__lower__unread-message-count';
const LONG_PREVIEW = 'a preview long enough to wrap onto the second line, so the unread badge beside it narrows the text';

test.describe('group channel list', () => {
  // B1
  test('renders channel previews on load and shows no loading placeholder', async ({ page, workerUser, createChannel }) => {
    await createChannel();
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));
    await expect(page.locator('.sendbird-channel-preview').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.sendbird-place-holder--loading')).not.toBeVisible();
  });

  // B2
  test('opens conversation and marks item active when channel is clicked', async ({ page, workerUser, createChannel }) => {
    await createChannel();
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));
    await page.locator('.sendbird-channel-preview').first().click({ timeout: 30_000 });
    await expect(page.locator('.sendbird-conversation')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.sendbird-channel-preview--active')).toBeVisible();
  });

  // B3
  test('shows no-channels placeholder when user has no channels', async ({ page, workerUser }) => {
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));
    await expect(
      page.locator('.sendbird-place-holder').filter({ hasText: /no channel/i }),
    ).toBeVisible({ timeout: 15_000 });
  });

  // B4
  test('auto-selects first channel and opens conversation on load', async ({ page, workerUser, createChannel }) => {
    await createChannel({ name: '[e2e] ch-a' });
    await createChannel({ name: '[e2e] ch-b' });
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));
    await expect(page.locator('.sendbird-conversation')).toBeVisible({ timeout: 30_000 });
    // Name the channel that has to be active — asserting only that something is active passes
    // even when the app picks a channel this test never made.
    const previews = page.locator('.sendbird-channel-preview');
    await expect(previews.filter({ hasText: '[e2e] ch-b' })).toHaveClass(/sendbird-channel-preview--active/);
    await expect(previews.filter({ hasText: '[e2e] ch-a' })).not.toHaveClass(/sendbird-channel-preview--active/);
    await expect(page.locator('.sendbird-chat-header').getByText('[e2e] ch-b')).toBeVisible();
  });

  // B9
  test('removes channel row after leaving from list context menu', async ({ page, workerUser, createChannel }) => {
    await createChannel();
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));
    const preview = page.locator('.sendbird-channel-preview').first();
    await expect(preview).toBeVisible({ timeout: 30_000 });
    await preview.hover();
    // Click the ⋮ MORE button in the channel preview action area
    await preview.locator('.sendbird-channel-preview__action [role="button"], .sendbird-channel-preview__action button').first().click({ timeout: 5_000 });
    // Click "Leave channel" from the dropdown
    await page.getByRole('menuitem', { name: /leave channel/i }).click({ timeout: 5_000 });
    // Confirm leave in the modal
    await page.getByRole('button', { name: /^leave$/i }).last().click({ timeout: 5_000 });
    await expect(page.locator('.sendbird-channel-preview')).toHaveCount(0, { timeout: 10_000 });
  });

  test('hides the unread badge in place while the row is hovered, leaving its spot to the menu button (CLNP-9109)', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const unreadName = `[e2e] hover-unread-${runTag}`;
    const unreadCh = await createChannel({ name: unreadName, memberIds: [secondUser.userId] });
    await platform.sendMessage(unreadCh.url, secondUser.userId, LONG_PREVIEW);
    await createChannel({ name: `[e2e] hover-active-${runTag}`, memberIds: [secondUser.userId] });
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));

    const row = page.locator('.sendbird-channel-preview').filter({ hasText: unreadName });
    const unreadCount = row.locator(UNREAD_COUNT);
    const lastMessage = row.locator('.sendbird-channel-preview__content__lower__last-message');
    await expect(unreadCount.locator('.sendbird-badge')).toBeVisible({ timeout: 20_000 });
    const widthBefore = (await lastMessage.boundingBox())?.width;

    await row.hover();
    await expect(row.locator('.sendbird-channel-preview__action .sendbird-iconbutton')).toBeVisible();
    await expect(unreadCount).toBeHidden();
    expect((await lastMessage.boundingBox())?.width).toBe(widthBefore);

    await page.mouse.move(0, 0);
    await expect(unreadCount.locator('.sendbird-badge')).toBeVisible();
  });

  test('keeps the unread badge on hover when the channel action renders no menu button (CLNP-9109)', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const unreadName = `[e2e] hover-unread-no-menu-${runTag}`;
    const unreadCh = await createChannel({ name: unreadName, memberIds: [secondUser.userId] });
    await platform.sendMessage(unreadCh.url, secondUser.userId, LONG_PREVIEW);
    await createChannel({ name: `[e2e] hover-active-no-menu-${runTag}`, memberIds: [secondUser.userId] });
    await page.goto(appPath('/group_channel', { userId: workerUser.userId }));

    const row = page.locator('.sendbird-channel-preview').filter({ hasText: unreadName });
    const badge = row.locator(UNREAD_COUNT).locator('.sendbird-badge');
    await expect(badge).toBeVisible({ timeout: 20_000 });
    await row.locator('.sendbird-channel-preview__action .sendbird-iconbutton')
      .evaluate((el) => el.classList.remove('sendbird-iconbutton'));
    await expect(row.locator('.sendbird-channel-preview__action .sendbird-iconbutton')).toHaveCount(0);
    const background = () => row.evaluate((el) => getComputedStyle(el).backgroundColor);
    const idleBackground = await background();

    await row.hover();
    await expect.poll(background).not.toBe(idleBackground);
    await expect(badge).toBeVisible();
  });

  test('keeps the unread badge on hover in the mobile layout, which has no menu button (CLNP-9109)', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const unreadName = `[e2e] hover-unread-mobile-${runTag}`;
    const unreadCh = await createChannel({ name: unreadName, memberIds: [secondUser.userId] });
    await platform.sendMessage(unreadCh.url, secondUser.userId, LONG_PREVIEW);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(appPath('/group_channel', { userId: workerUser.userId, breakpoint: 'true' }));

    const row = page.locator('.sendbird-channel-preview').filter({ hasText: unreadName });
    const badge = row.locator(UNREAD_COUNT).locator('.sendbird-badge');
    await expect(badge).toBeVisible({ timeout: 20_000 });
    const background = () => row.evaluate((el) => getComputedStyle(el).backgroundColor);
    const idleBackground = await background();

    await row.hover();
    await expect.poll(background).not.toBe(idleBackground);
    await expect(row.locator('.sendbird-channel-preview__action')).toHaveCount(0);
    await expect(badge).toBeVisible();
  });
});
