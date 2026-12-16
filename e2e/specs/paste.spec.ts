import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../fixtures';
import { messageByText, openFirstGroupChannel, openMessageMenu, sendText } from '../utils/actions';
import { SERVER_RESPONSE_TIMEOUT } from '../utils/constants';
import * as platform from '../utils/platform';

const composer = (page: Page) => page.locator('.sendbird-message-input [role="textbox"]').first();

async function pasteAtCaret(input: Locator, data: { text: string; html?: string }) {
  await input.evaluate((el, { text, html }) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    if (html) clipboardData.setData('text/html', html);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, data);
}

async function paste(input: Locator, data: { text: string; html?: string }) {
  await input.click();
  await input.evaluate((el) => {
    const caret = document.createRange();
    caret.selectNodeContents(el);
    caret.collapse(false);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(caret);
  });
  await pasteAtCaret(input, data);
}

const shownText = (input: Locator) => input.evaluate((el) => (el.textContent ?? '').replace(/\u200B/g, ''));
const innerHtml = (input: Locator) => input.evaluate((el) => el.innerHTML);
const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

test.describe('group channel — paste', () => {
  test('sends pasted Japanese and Korean text unchanged (CLNP-5419)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const text = `こんにちは 世界 漢字 안녕하세요 ㄱㄴㄷ ${Date.now()}`;

    const input = composer(page);
    await paste(input, { text });
    await expect.poll(() => shownText(input)).toBe(text);
    await input.press('Enter');

    await expect(messageByText(page, text)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(text);
  });

  test('pastes formatted text as its plain text, keeping line breaks (CLNP-6276)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const lines = [`First line ${Date.now()}`, 'Second line'];
    const html = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-e2e">'
      + `<p dir="ltr"><span style="font-weight:700;">${lines[0]}</span></p>`
      + `<p dir="ltr"><span style="font-style:italic;">${lines[1]}</span></p></b>`;
    const text = lines.join('\n');

    const input = composer(page);
    await paste(input, { text, html });
    await expect.poll(() => shownText(input)).toBe(text);
    await expect(input.locator('b, i, p, span[style]')).toHaveCount(0);
    await input.press('Enter');

    await expect(messageByText(page, lines[0])).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(text);
  });

  test('leaves no zero-width space in a message sent after pasting (CLNP-8323)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const url = `https://sendbird.com/docs?e2e=${Date.now()}`;

    const input = composer(page);
    await paste(input, { text: url });
    await input.press('Enter');

    await expect(messageByText(page, url)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(url);
  });

  test('leaves no zero-width space in a message edited by pasting (CLNP-8323)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const original = `[e2e-paste-edit] ${Date.now()}`;
    const appended = ' EDITED';
    const edited = `${original}${appended}`;
    await sendText(page, original);
    await expect(messageByText(page, original)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });

    await openMessageMenu(page, original);
    await page.getByRole('menuitem', { name: /edit/i }).first().click();
    const editInput = page.locator('.sendbird-message-input__edit [role="textbox"]');
    await paste(editInput, { text: appended });
    await page.locator('.sendbird-message-input--edit-action__save').click();

    await expect(page.locator('.sendbird-conversation__messages').getByText(edited)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    await expect.poll(() => platform.getLatestMessageText(channel.url), { timeout: SERVER_RESPONSE_TIMEOUT }).toBe(edited);
  });

  test('sends pasted angle brackets as they were copied (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const text = `if (a < b && c > d) -> <3 ${Date.now()}`;

    const input = composer(page);
    await paste(input, { text });
    await expect.poll(() => shownText(input)).toBe(text);
    await input.press('Enter');

    await expect(messageByText(page, text)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(text);
  });

  test('sends angle brackets from a paste that also carries HTML as they were copied (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const text = `<div class="e2e"> ${Date.now()}`;
    const html = `<meta charset="utf-8"><code style="font-family:monospace;">${escapeHtml(text)}</code>`;

    const input = composer(page);
    await paste(input, { text, html });
    await expect.poll(() => shownText(input)).toBe(text);
    await input.press('Enter');

    await expect(messageByText(page, text)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(text);
  });

  test('saves angle brackets pasted into the edit input as they were copied (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const original = `[e2e-paste-edit] ${Date.now()}`;
    const appended = ' <EDITED>';
    const edited = `${original}${appended}`;
    await sendText(page, original);
    await expect(messageByText(page, original)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });

    await openMessageMenu(page, original);
    await page.getByRole('menuitem', { name: /edit/i }).first().click();
    const editInput = page.locator('.sendbird-message-input__edit [role="textbox"]');
    await paste(editInput, { text: appended });
    await page.locator('.sendbird-message-input--edit-action__save').click();

    await expect(page.locator('.sendbird-conversation__messages').getByText(edited)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    await expect.poll(() => platform.getLatestMessageText(channel.url), { timeout: SERVER_RESPONSE_TIMEOUT }).toBe(edited);
  });

  test('adds no line break when pasting into an input emptied with Backspace (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const text = `[e2e-paste-emptied] ${Date.now()}`;

    const input = composer(page);
    await input.click();
    await input.pressSequentially('abc');
    for (let i = 0; i < 3; i += 1) await input.press('Backspace');
    await expect.poll(() => innerHtml(input)).toBe('<br>');
    await pasteAtCaret(input, { text });
    await input.press('Enter');

    await expect(messageByText(page, text)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(text);
  });

  test('adds no line break when pasting into an emptied edit input (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const original = `[e2e-paste-edit-emptied] ${Date.now()}`;
    const replaced = `[e2e-paste-edit-replaced] ${Date.now()}`;
    await sendText(page, original);
    await expect(messageByText(page, original)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });

    await openMessageMenu(page, original);
    await page.getByRole('menuitem', { name: /edit/i }).first().click();
    const editInput = page.locator('.sendbird-message-input__edit [role="textbox"]');
    await editInput.click();
    await editInput.press('ControlOrMeta+a');
    await editInput.press('Backspace');
    await expect.poll(() => innerHtml(editInput)).toBe('<br>');
    await pasteAtCaret(editInput, { text: replaced });
    await page.locator('.sendbird-message-input--edit-action__save').click();

    await expect(page.locator('.sendbird-conversation__messages').getByText(replaced)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    await expect.poll(() => platform.getLatestMessageText(channel.url), { timeout: SERVER_RESPONSE_TIMEOUT }).toBe(replaced);
  });

  test('adds no line break when pasting on a new line started with Shift+Enter (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const first = `[e2e-paste-newline] ${Date.now()}`;
    const second = 'second line';

    const input = composer(page);
    await input.click();
    await input.pressSequentially(first);
    await input.press('Shift+Enter');
    await expect.poll(() => innerHtml(input)).toBe(`${first}\n\n`);
    await pasteAtCaret(input, { text: second });
    await input.press('Enter');

    await expect(messageByText(page, first)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(`${first}\n${second}`);
  });

  test('adds no line break when pasting again on a new line after an earlier paste (CLNP-8983)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const first = `[e2e-paste-twice] ${Date.now()}`;
    const pasted = ' pasted';
    const second = 'second line';

    const input = composer(page);
    await input.click();
    await input.pressSequentially(first);
    await pasteAtCaret(input, { text: pasted });
    await input.press('Shift+Enter');
    await expect.poll(() => innerHtml(input)).toBe(`${first}${pasted}\u200B\n\n`);
    await pasteAtCaret(input, { text: second });
    await input.press('Enter');

    await expect(messageByText(page, first)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(`${first}${pasted}\n${second}`);
  });

  test('adds no line break when pasting over every line, including an empty one from Shift+Enter (CLNP-9133)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const first = `[e2e-paste-over-lines] ${Date.now()}`;
    const replaced = `[e2e-paste-over-lines-replaced] ${Date.now()}`;

    const input = composer(page);
    await input.click();
    await input.pressSequentially(first);
    await input.press('Shift+Enter');
    await expect.poll(() => innerHtml(input)).toBe(`${first}\n\n`);
    await input.press('ControlOrMeta+a');
    await pasteAtCaret(input, { text: replaced });
    await input.press('Enter');

    await expect(messageByText(page, replaced)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(replaced);
  });

  test('adds no line break when replacing the line above an empty one from Shift+Enter (CLNP-9133)', async ({ page, workerUser, createChannel }) => {
    const channel = await createChannel();
    await openFirstGroupChannel(page, { userId: workerUser.userId });
    const first = `[e2e-paste-over-last-line] ${Date.now()}`;
    const second = 'second line';
    const replaced = 'replaced line';

    const input = composer(page);
    await input.click();
    await input.pressSequentially(first);
    await input.press('Shift+Enter');
    await input.pressSequentially(second);
    await input.press('Shift+Enter');
    await expect.poll(() => innerHtml(input)).toBe(`${first}\n${second}\n\n`);
    await input.press('Shift+ArrowUp');
    await pasteAtCaret(input, { text: replaced });
    await input.press('Enter');

    await expect(messageByText(page, first)).toBeVisible({ timeout: SERVER_RESPONSE_TIMEOUT });
    expect(await platform.getLatestMessageText(channel.url)).toBe(`${first}\n${replaced}`);
  });
});
