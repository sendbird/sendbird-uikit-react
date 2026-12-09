import React from 'react';
import { render } from '@testing-library/react';

import OGMessageItemBody from "../index";
import { MessageProvider } from '../../../modules/Message/context/MessageProvider';

vi.mock('../../../lib/Sendbird/context/hooks/useSendbird', () => ({
  __esModule: true,
  default: () => ({ state: { config: {}, stores: {} } }),
}));

describe('ui/OGMessageItemBody', () => {
  it('should do a snapshot test of the OGMessageItemBody DOM', function() {
    const text = "example-text";
    const message = {
      ogMetaData: {
        title: text,
        description: text,
        url: text,
        defaultImage: {
          url: 'https://image-url.com'
        },
      },
      message: text,
    };
    const { asFragment } = render(
      <MessageProvider message={message}>
        <OGMessageItemBody message={message} />
      </MessageProvider>
    );
    expect(asFragment()).toMatchSnapshot();
  });

  it('should add .sendbird-og-message-item-body__og-thumbnail__image-empty classname when image is empty', () => {
    const message = {
      message: 'example-text',
      ogMetaData: { defaultImage: { url: undefined } },
    };
    const { container } = render(
      <MessageProvider message={message}>
        <OGMessageItemBody message={message} />
      </MessageProvider>
    );
    expect(container.getElementsByClassName('sendbird-og-message-item-body__og-thumbnail__empty').length).toBe(1);
  });

  it('should show < and > that a mention template stores as &#60; and &#62;', () => {
    const message = {
      message: '@Alice https://example.com a < b > c',
      mentionedMessageTemplate: '@{alice} https://example.com a &#60; b &#62; c &amp;',
      mentionedUsers: [{ userId: 'alice', nickname: 'Alice' }],
      ogMetaData: { url: 'https://example.com', defaultImage: { url: undefined } },
    };
    const { container } = render(
      <MessageProvider message={message}>
        <OGMessageItemBody message={message} isMentionEnabled />
      </MessageProvider>
    );
    const body = container.querySelector('.sendbird-og-message-item-body__text-bubble');
    expect(body.querySelector('.sendbird-word__mention').textContent).toBe('@Alice');
    expect(body.textContent).toContain('a < b > c &amp;');
    expect(body.textContent).not.toContain('&#6');
  });
});
