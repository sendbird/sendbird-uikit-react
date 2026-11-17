import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { test } from '../fixtures';
import { messageByText, openFirstGroupChannel } from '../utils/actions';
import * as platform from '../utils/platform';
import { SERVER_RESPONSE_TIMEOUT } from '../utils/constants';

const REPLY_COUNT = 60;

const threadPanel = (page: Page) => page.locator('.sendbird-thread-ui');
const threadScroll = (page: Page) => page.locator('.sendbird-thread-ui--scroll');
const threadReply = (page: Page, text: string) => threadPanel(page).getByText(text, { exact: true });
const replyBodies = (page: Page) => threadPanel(page).locator('.sendbird-thread-list-item .sendbird-text-message-item-body');
const replyTexts = (prefix: string, count = REPLY_COUNT) => Array.from({ length: count }, (_, i) => `${prefix} reply ${i + 1}`);

async function seedThread(
  channelUrl: string,
  senderId: string,
  prefix: string,
  { count = REPLY_COUNT, replyToChannelAt }: { count?: number; replyToChannelAt?: number } = {},
) {
  const parentId = await platform.sendMessage(channelUrl, senderId, `${prefix} parent`);
  for (let i = 1; i <= count; i++) {
    await platform.replyToMessage(channelUrl, parentId, senderId, `${prefix} reply ${i}`, i === replyToChannelAt);
  }
}

async function scrollThreadUntilVisible(page: Page, edge: 'top' | 'bottom', text: string) {
  await expect(async () => {
    await threadScroll(page).evaluate((el, toTop) => {
      el.scrollTop = toTop ? 0 : el.scrollHeight;
    }, edge === 'top');
    await expect(threadReply(page, text)).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

test.describe('thread — extended', () => {
  // F5
  test('loads every earlier reply once when a long thread is scrolled up', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
    await seedThread(channel.url, secondUser.userId, '[thread-up]');

    await openFirstGroupChannel(page, { userId: workerUser.userId, replyType: 'THREAD' });
    await page.locator('.sendbird-ui-thread-replies').first().click({ timeout: 15_000 });
    await expect(threadReply(page, `[thread-up] reply ${REPLY_COUNT}`)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    await expect(threadReply(page, '[thread-up] reply 1')).toHaveCount(0);

    await threadScroll(page).evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(threadReply(page, `[thread-up] reply ${REPLY_COUNT}`)).toBeInViewport();
    await scrollThreadUntilVisible(page, 'top', '[thread-up] reply 1');
    await expect(replyBodies(page)).toHaveText(replyTexts('[thread-up]'));
  });

  test('loads every later reply once when a thread opened from its first reply is scrolled down', async ({
    page, workerUser, secondUser, createChannel,
  }) => {
    const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
    await seedThread(channel.url, secondUser.userId, '[thread-down]', { replyToChannelAt: 1 });

    await openFirstGroupChannel(page, {
      userId: workerUser.userId,
      replyType: 'THREAD',
      groupChannel_threadReplySelectType: 'thread',
    });
    await messageByText(page, '[thread-down] reply 1').locator('.sendbird-quote-message').click({ timeout: 15_000 });
    await expect(threadReply(page, '[thread-down] reply 1')).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    await expect(threadReply(page, `[thread-down] reply ${REPLY_COUNT}`)).toHaveCount(0);

    await scrollThreadUntilVisible(page, 'bottom', `[thread-down] reply ${REPLY_COUNT}`);
    await expect(replyBodies(page)).toHaveText(replyTexts('[thread-down]'));
  });

  test.describe('loading more replies of a thread (CLNP-8988)', () => {
    test('loads them without scrolling when the newest page fits in the panel', async ({
      page, workerUser, secondUser, createChannel,
    }) => {
      const count = 40;
      await page.setViewportSize({ width: 1280, height: 2000 });
      const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
      await seedThread(channel.url, secondUser.userId, '[thread-fit]', { count });

      await openFirstGroupChannel(page, { userId: workerUser.userId, replyType: 'THREAD' });
      await page.locator('.sendbird-ui-thread-replies').first().click({ timeout: 15_000 });
      await expect(threadReply(page, `[thread-fit] reply ${count}`)).toBeAttached({ timeout: SERVER_RESPONSE_TIMEOUT });

      await expect(threadReply(page, '[thread-fit] reply 1')).toBeInViewport({ timeout: SERVER_RESPONSE_TIMEOUT });
      await expect(replyBodies(page)).toHaveText(replyTexts('[thread-fit]', count));
    });

    test('loads them when the wheel scrolls up at the top of the panel', async ({
      page, workerUser, secondUser, createChannel,
    }) => {
      const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
      await seedThread(channel.url, secondUser.userId, '[thread-wheel]');
      const lastBeforeNewestPage = `[thread-wheel] reply ${REPLY_COUNT - 25}`;

      await openFirstGroupChannel(page, { userId: workerUser.userId, replyType: 'THREAD' });
      await page.locator('.sendbird-ui-thread-replies').first().click({ timeout: 15_000 });
      await expect(threadReply(page, `[thread-wheel] reply ${REPLY_COUNT}`)).toBeAttached({ timeout: SERVER_RESPONSE_TIMEOUT });
      await expect(threadReply(page, lastBeforeNewestPage)).toHaveCount(0);
      await expect.poll(() => threadScroll(page).evaluate((el) => el.scrollTop)).toBe(0);

      await threadScroll(page).hover();
      await page.mouse.wheel(0, -300);
      await expect(threadReply(page, lastBeforeNewestPage)).toBeAttached({ timeout: SERVER_RESPONSE_TIMEOUT });

      await scrollThreadUntilVisible(page, 'top', '[thread-wheel] reply 1');
      await expect(replyBodies(page)).toHaveText(replyTexts('[thread-wheel]'));
    });

    test('does not load them on its own for a thread opened from a reply, while the wheel still loads them', async ({
      page, workerUser, secondUser, createChannel,
    }) => {
      await page.setViewportSize({ width: 1280, height: 2400 });
      const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
      await seedThread(channel.url, secondUser.userId, '[thread-anchor]', { replyToChannelAt: REPLY_COUNT });
      const openingReply = `[thread-anchor] reply ${REPLY_COUNT}`;
      const earlierReply = `[thread-anchor] reply ${REPLY_COUNT - 26}`;

      await openFirstGroupChannel(page, {
        userId: workerUser.userId,
        replyType: 'THREAD',
        groupChannel_threadReplySelectType: 'thread',
      });
      await messageByText(page, openingReply).locator('.sendbird-quote-message').click({ timeout: 15_000 });
      await expect(threadReply(page, openingReply)).toBeInViewport({ timeout: SERVER_RESPONSE_TIMEOUT });

      await page.waitForTimeout(3_000);
      await expect(threadReply(page, earlierReply)).toHaveCount(0);
      await expect(threadReply(page, openingReply)).toBeInViewport();

      await threadScroll(page).hover();
      await page.mouse.wheel(0, -300);
      await expect(threadReply(page, earlierReply)).toBeAttached({ timeout: SERVER_RESPONSE_TIMEOUT });
      await expect(threadReply(page, openingReply)).toBeInViewport();
    });

    test('fills the panel with later replies for a thread opened from an early reply, without moving the view', async ({
      page, workerUser, secondUser, createChannel,
    }) => {
      await page.setViewportSize({ width: 1280, height: 2400 });
      const channel = await createChannel({ seedMessage: null, memberIds: [secondUser.userId] });
      await seedThread(channel.url, secondUser.userId, '[thread-later]', { replyToChannelAt: 1 });
      const openingReply = '[thread-later] reply 1';
      const lastOfFirstFill = 1 + 25 + 25;

      await openFirstGroupChannel(page, {
        userId: workerUser.userId,
        replyType: 'THREAD',
        groupChannel_threadReplySelectType: 'thread',
      });
      await messageByText(page, openingReply).locator('.sendbird-quote-message').click({ timeout: 15_000 });
      await expect(threadReply(page, openingReply)).toBeInViewport({ timeout: SERVER_RESPONSE_TIMEOUT });

      await expect(threadReply(page, `[thread-later] reply ${lastOfFirstFill}`)).toBeAttached({ timeout: SERVER_RESPONSE_TIMEOUT });
      await expect.poll(async () => {
        const overflows = await threadScroll(page).evaluate((el) => el.scrollHeight > el.clientHeight);
        return overflows || (await replyBodies(page).count()) === REPLY_COUNT;
      }, { timeout: SERVER_RESPONSE_TIMEOUT }).toBe(true);
      await expect(threadReply(page, openingReply)).toBeInViewport();
      expect(await threadScroll(page).evaluate((el) => el.scrollTop)).toBe(0);
      const loadedTexts = await replyBodies(page).allTextContents();
      expect(loadedTexts).toEqual(replyTexts('[thread-later]', loadedTexts.length));
    });
  });
});
