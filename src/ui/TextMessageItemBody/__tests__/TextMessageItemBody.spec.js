import React from 'react';
import { render } from '@testing-library/react';

import TextMessageItemBody from "../index";
import { MessageProvider } from '../../../modules/Message/context/MessageProvider';

vi.mock('../../../lib/Sendbird/context/hooks/useSendbird', () => ({
  __esModule: true,
  default: () => ({ state: { config: {}, stores: {} } }),
}));

const createMockMessage = (process) => {
  const mockMessage = {
    message: '',
    updatedAt: 0,
    reactions: [],
    messageType: 'user',
    isUserMessage: () => true,
  };
  return process ? process(mockMessage) : mockMessage;
};

describe('ui/TextMessageItemBody', () => {
  it('should have class names of own basic status', () => {
    const insertingClassName = 'test-class-name';
    const message = createMockMessage();
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          className={insertingClassName}
          message={message}
        />
      </MessageProvider>
    );
    expect(
      container.getElementsByClassName(insertingClassName)
    ).toHaveLength(1);
    expect(
      container.getElementsByClassName('sendbird-text-message-item-body')
    ).toHaveLength(1);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.outgoing')
    ).toHaveLength(0);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.incoming')
    ).toHaveLength(1);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.mouse-hover')
    ).toHaveLength(0);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.reactions')
    ).toHaveLength(0);
    expect(
      container.getElementsByClassName('sendbird-text-message-item-body__message')
    ).toHaveLength(0);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body__message.edited')
    ).toHaveLength(0);
  });

  it('should have class name by isByMe is true', () => {
    const message = createMockMessage();
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          message={message}
          isByMe
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.outgoing')
    ).toHaveLength(1);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.incoming')
    ).toHaveLength(0);
  });
  it('should have class name by isByMe is false', () => {
    const message = createMockMessage();
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          message={message}
          isByMe={false}
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.outgoing')
    ).toHaveLength(0);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.incoming')
    ).toHaveLength(1);
  });

  it('should have class name by mouse hover prop', () => {
    const message = createMockMessage();
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          message={message}
          mouseHover
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.mouse-hover')
    ).toHaveLength(1);
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.incoming.mouse-hover')
    ).toHaveLength(1);
  });

  it('should have class name by reactions of message prop', () => {
    const message = createMockMessage((mockMessage) => ({
      ...mockMessage,
      reactions: [{}, {}, {}],
    }))
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          isReactionEnabled
          message={message}
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body.reactions')
    ).toHaveLength(1);
  });

  it('should have words component by split message', () => {
    const messageText = 'First second third fourth fifth';
    const message = createMockMessage((mockMessage) => ({
      ...mockMessage,
      message: messageText,
    }))
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          message={message}
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body__message.edited')
    ).toHaveLength(0);
  });
  it('should have words component by split message when message has updatedAt', () => {
    const messageText = 'First second third fourth fifth';
    const message = createMockMessage((mockMessage) => ({
      ...mockMessage,
      message: messageText,
      updatedAt: 10101010,
    }))
    const { container } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          message={message}
        />
      </MessageProvider>
    );
    expect(
      container.querySelectorAll('.sendbird-text-message-item-body__message.edited')
    ).toHaveLength(1);
  });

  it('should do a snapshot test of the TextMessageItemBody DOM', function () {
    const message = createMockMessage((mock) => ({
      ...mock,
      message: 'First second third fourth fifth',
      updatedAt: 1010,
      reactions: [{}, {}, {}],
    }))
    const { asFragment } = render(
      <MessageProvider message={message}>
        <TextMessageItemBody
          className="class-name-for-snapshot"
          message={message}
          isByMe
          mouseHover
        />
      </MessageProvider>
    );
    expect(asFragment()).toMatchSnapshot();
  });

  describe('mention message', () => {
    const createMentionMessage = (template, message = '') => createMockMessage((mock) => ({
      ...mock,
      message,
      mentionedMessageTemplate: template,
      mentionedUsers: [{ userId: 'alice', nickname: 'Alice' }],
    }));
    const renderBody = (message, isMentionEnabled = true) => render(
      <MessageProvider message={message}>
        <TextMessageItemBody message={message} isMentionEnabled={isMentionEnabled} />
      </MessageProvider>
    );

    it('should show < and > that the template stores as &#60; and &#62;', () => {
      const { container } = renderBody(createMentionMessage('@{alice} a &#60; b &#62; c'));
      expect(container.querySelector('.sendbird-word__mention').textContent).toBe('@Alice');
      expect(container.textContent).toContain('a < b > c');
      expect(container.textContent).not.toContain('&#6');
    });

    it('should show every other & sequence in the template as written', () => {
      const { container } = renderBody(createMentionMessage('@{alice} &lt; &amp; &#38; ?a=1&region=us Q&A'));
      expect(container.textContent).toContain('&lt; &amp; &#38; ?a=1&region=us Q&A');
    });

    it('should show a tag stored in the template as text', () => {
      const { container } = renderBody(createMentionMessage('@{alice} &#60;img src=x onerror=alert(1)&#62;'));
      expect(container.querySelector('img')).toBeNull();
      expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
    });

    it('should end a link where < follows it, as in a message without mentions', () => {
      const { container } = renderBody(createMentionMessage('@{alice} see https://example.com/x&#60;y&#62;'));
      const links = container.querySelectorAll('a.sendbird-link-label');
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute('href')).toBe('https://example.com/x');
      expect(links[0].textContent).toBe('https://example.com/x');
      expect(container.textContent).toContain('https://example.com/x<y>');
    });

    it('should show the message text as written when mentions are off', () => {
      const { container } = renderBody(createMentionMessage('@{alice} a &#60; b', '@Alice a &#60; b'), false);
      expect(container.querySelector('.sendbird-word__mention')).toBeNull();
      expect(container.textContent).toContain('@Alice a &#60; b');
    });
  });
});
