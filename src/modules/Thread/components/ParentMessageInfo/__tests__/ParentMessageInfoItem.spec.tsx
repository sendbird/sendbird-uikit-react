import React from 'react';
import { render } from '@testing-library/react';

import ParentMessageInfoItem from '../ParentMessageInfoItem';
import { MessageProvider } from '../../../../Message/context/MessageProvider';
import { useLocalization } from '../../../../../lib/LocalizationContext';
import { useMediaQueryContext } from '../../../../../lib/MediaQueryContext';
import useSendbird from '../../../../../lib/Sendbird/context/hooks/useSendbird';
import useThread from '../../../context/useThread';

vi.mock('../../../../../lib/LocalizationContext', async () => {
  const reactModule = await vi.importActual<typeof import('react')>('react');
  return {
    __esModule: true,
    LocalizationContext: reactModule.createContext({ stringSet: {} }),
    useLocalization: vi.fn(),
  };
});
vi.mock('../../../../../lib/MediaQueryContext', () => ({
  __esModule: true,
  useMediaQueryContext: vi.fn(),
}));
vi.mock('../../../../../lib/Sendbird/context/hooks/useSendbird', () => ({
  __esModule: true,
  default: vi.fn(),
  useSendbird: vi.fn(),
}));
vi.mock('../../../context/useThread', () => ({
  __esModule: true,
  default: vi.fn(),
}));
vi.mock('../../../../Channel/context/hooks/useThreadMessageKindKeySelector', () => ({
  __esModule: true,
  useThreadMessageKindKeySelector: () => 'thread-message-kind-key',
}));
vi.mock('../../../../Channel/context/hooks/useFileInfoListWithUploaded', () => ({
  __esModule: true,
  useFileInfoListWithUploaded: () => [],
}));

const createParentMessage = (mentionedMessageTemplate: string, message = '') => ({
  messageId: 1,
  messageType: 'user',
  message,
  mentionedMessageTemplate,
  mentionedUsers: [{ userId: 'alice', nickname: 'Alice' }],
  reactions: [],
  createdAt: 0,
  updatedAt: 0,
  sender: { userId: 'bob', nickname: 'Bob', profileUrl: '' },
  isUserMessage: () => true,
  isFileMessage: () => false,
  isMultipleFilesMessage: () => false,
  isAdminMessage: () => false,
}) as any;

const renderItem = (message: any) => render(
  <MessageProvider message={message}>
    <ParentMessageInfoItem message={message} />
  </MessageProvider>,
);

describe('modules/Thread/ParentMessageInfoItem', () => {
  const mockConfig = (enableMention: boolean) => {
    (useSendbird as any).mockReturnValue({
      state: {
        config: {
          logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
          groupChannel: { enableMention, enableReactions: false, enableMarkdownForUserMessage: false },
        },
        stores: {},
        eventHandlers: {},
      },
    });
  };

  beforeEach(() => {
    (useMediaQueryContext as any).mockReturnValue({ isMobile: false });
    (useLocalization as any).mockReturnValue({ stringSet: {} });
    (useThread as any).mockReturnValue({
      state: { currentChannel: null, emojiContainer: {}, nicknamesMap: new Map(), filterEmojiCategoryIds: undefined },
      actions: { toggleReaction: vi.fn() },
    });
    mockConfig(true);
  });

  it('should show < and > that a mention template stores as &#60; and &#62;', () => {
    const { container } = renderItem(createParentMessage('@{alice} a &#60; b &#62; c &amp;'));
    const text = container.querySelector('.sendbird-parent-message-info-item__text-message');
    expect(text?.querySelector('.sendbird-word__mention')?.textContent).toBe('@Alice');
    expect(text?.textContent).toContain('a < b > c &amp;');
    expect(text?.textContent).not.toContain('&#6');
  });

  it('should show the message text as written when mentions are off', () => {
    mockConfig(false);
    const { container } = renderItem(createParentMessage('@{alice} a &#60; b', '@Alice a &#60; b'));
    const text = container.querySelector('.sendbird-parent-message-info-item__text-message');
    expect(text?.querySelector('.sendbird-word__mention')).toBeNull();
    expect(text?.textContent).toContain('@Alice a &#60; b');
  });
});
