import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import MessageInput from '../index';
import { useLocalization } from '../../../lib/LocalizationContext';
import useSendbird from '../../../lib/Sendbird/context/hooks/useSendbird';

vi.mock('../../../lib/Sendbird/context/hooks/useSendbird', async () => ({
  __esModule: true,
  default: vi.fn(),
  useSendbird: vi.fn(),
}));
vi.mock('../../../lib/LocalizationContext', async () => ({
  ...await vi.importActual('../../../lib/LocalizationContext'),
  useLocalization: vi.fn(),
}));

const channel = { isGroupChannel: () => true };
const mentionedUsers = [{ userId: 'alice', nickname: 'Alice' }];

const clickSave = () => {
  fireEvent.click(document.getElementsByClassName('sendbird-message-input--edit-action__save')[0]);
};

const openEdit = (message, props = {}) => {
  const onUpdateMessage = vi.fn();
  render(
    <MessageInput
      isEdit
      channel={channel}
      message={{ messageId: 123, ...message }}
      onUpdateMessage={onUpdateMessage}
      {...props}
    />,
  );
  return { input: screen.getByRole('textbox'), onUpdateMessage };
};

describe('MessageInput edit mode fill (CLNP-9134)', () => {
  beforeEach(() => {
    useSendbird.mockReturnValue({
      state: { config: { groupChannel: { enableDocument: true, enableMarkdownForUserMessage: false } } },
    });
    useLocalization.mockReturnValue({ stringSet: {} });
  });

  describe('message without mentions', () => {
    it.each([
      ['a link whose query looks like character references', 'https://example.com/?a=1&region=us&param=2&current=3&section=4'],
      ['character references typed as text', 'a &lt; b &amp;&amp; c &#60; d &#x3E;'],
      ['a tag typed as text', 'Hi <b>bold</b> <img src=x onerror=alert(1)>'],
      ['an & that is not a reference', 'Q&A R&D AT&T'],
    ])('should show and save %s as written', (_, text) => {
      const { input, onUpdateMessage } = openEdit({ message: text });

      expect(input.textContent).toBe(text);
      expect(input.children).toHaveLength(0);

      clickSave();
      expect(onUpdateMessage).toHaveBeenCalledTimes(1);
      expect(onUpdateMessage.mock.calls[0][0].message).toBe(text);
    });
  });

  describe('message with mentions', () => {
    const openMentionEdit = (mentionedMessageTemplate) => openEdit(
      { message: '', mentionedMessageTemplate, mentionedUsers },
      { isMentionEnabled: true },
    );
    const textAfterLabel = (input) => Array.from(input.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join('');

    it('should show < and > that the template stores as &#60; and &#62;, and every other & as written', () => {
      const template = '@{alice} a &#60; b &#62; c ?x=1&region=us &amp; &lt;';
      const { input, onUpdateMessage } = openMentionEdit(template);

      expect(input.querySelector('[data-userid="alice"]')).not.toBeNull();
      expect(textAfterLabel(input)).toBe(' a < b > c ?x=1&region=us &amp; &lt;');

      clickSave();
      const params = onUpdateMessage.mock.calls[0][0];
      expect(params.mentionTemplate).toBe(template);
      expect(params.message).toContain(' a < b > c ?x=1&region=us &amp; &lt;');
      expect(params.mentionedUserIds).toEqual(['alice']);
    });

    it.each([
      ['stored as &#60; and &#62;', '@{alice} &#60;img src=x onerror=alert(1)&#62;'],
      ['stored as raw < and >', '@{alice} <img src=x onerror=alert(1)>'],
    ])('should show a tag %s as text', (_, template) => {
      const { input, onUpdateMessage } = openMentionEdit(template);

      expect(input.querySelector('img')).toBeNull();
      expect(textAfterLabel(input)).toBe(' <img src=x onerror=alert(1)>');

      clickSave();
      expect(onUpdateMessage.mock.calls[0][0].mentionTemplate).toBe('@{alice} &#60;img src=x onerror=alert(1)&#62;');
    });
  });
});
