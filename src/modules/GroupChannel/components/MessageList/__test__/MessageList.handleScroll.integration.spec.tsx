import React, { useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MessageList } from '../index';
import { useGroupChannel } from '../../../context/hooks/useGroupChannel';
import useSendbird from '../../../../../lib/Sendbird/context/hooks/useSendbird';
import { useLocalization } from '../../../../../lib/LocalizationContext';

vi.mock('../../../../Message/context/MessageProvider', () => ({
  MessageProvider: ({ children }: any) => children,
}));
vi.mock('../../../context/hooks/useGroupChannel', () => ({ useGroupChannel: vi.fn() }));
vi.mock('../../../../../lib/Sendbird/context/hooks/useSendbird', () => ({ default: vi.fn() }));
vi.mock('../../../../../lib/LocalizationContext', async () => ({
  ...(await vi.importActual('../../../../../lib/LocalizationContext')),
  useLocalization: vi.fn(),
}));

const CLIENT_HEIGHT = 500;
const MESSAGE_HEIGHT = 50;

const scrollTops = new WeakMap<Element, number>();
const isList = (element: Element) => element.classList.contains('sendbird-conversation__messages-padding');
const contentHeight = (element: Element) => element.children.length * MESSAGE_HEIGHT;
const maxScrollTop = (element: Element) => Math.max(0, contentHeight(element) - CLIENT_HEIGHT);

const t0 = 1700000000000;
const messageRange = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => ({
  messageId: from + index,
  createdAt: t0 + (from + index) * 1000,
  sendingStatus: 'succeeded',
  messageType: 'user',
  sender: { userId: 'user-2' },
  isUserMessage: () => true,
  isFileMessage: () => false,
  isAdminMessage: () => false,
}));

const currentChannel = {
  url: 'channel-1',
  myLastRead: 0,
  unreadMessageCount: 0,
  isFrozen: false,
  lastMessage: { createdAt: 0 },
  isGroupChannel: () => true,
  getUnreadMemberCount: () => 0,
  getUndeliveredMemberCount: () => 0,
};
const sendbirdState = {
  config: {
    userId: 'user-1',
    htmlTextDirection: 'ltr',
    forceLeftToRightMessageLayout: false,
    groupChannel: { enableMarkAsUnread: false, enableTypingIndicator: false, typingIndicatorTypes: undefined },
  },
  stores: { sdkStore: { sdk: {} } },
};

const ReportsHeightOnMount = ({ message, handleScroll }: any) => {
  useEffect(() => { handleScroll(); }, []);
  return <div>{message.messageId}</div>;
};
const renderMessage: any = (props: any) => <ReportsHeightOnMount {...props} />;

const setup = (hasNext: boolean, loadNext: () => Promise<void>) => {
  const scrollPubSub = { publish: vi.fn(), subscribe: vi.fn() };
  const shared = {
    channelUrl: 'channel-1',
    hasNext: () => hasNext,
    hasPrevious: () => false,
    loading: false,
    newMessages: [],
    isScrollBottomReached: true,
    isMessageGroupingEnabled: true,
    currentChannel,
    replyType: 'NONE',
    scrollPubSub,
    loadNext: vi.fn(loadNext),
    loadPrevious: vi.fn(() => Promise.resolve()),
    resetNewMessages: vi.fn(),
    scrollRef: { current: null },
    scrollPositionRef: { current: 0 },
    scrollDistanceFromBottomRef: { current: 0 },
    markAsUnreadSourceRef: { current: null },
    readState: 'read',
    autoscrollMessageOverflowToTop: true,
  };
  const actions = {
    scrollToBottom: vi.fn(),
    setIsScrollBottomReached: vi.fn(),
    markAsReadAll: vi.fn(),
    markAsUnread: vi.fn(),
    scrollToMessage: vi.fn(),
  };
  const showMessages = (messages: unknown[]) => {
    vi.mocked(useGroupChannel).mockReturnValue({ state: { ...shared, messages }, actions } as any);
  };
  return { scrollPubSub, loadNext: shared.loadNext, showMessages };
};

describe('GroupChannel/MessageList handleScroll from a custom message (CLNP-9133)', () => {
  beforeEach(() => {
    vi.mocked(useSendbird).mockReturnValue({ state: sendbirdState } as any);
    vi.mocked(useLocalization).mockReturnValue({ stringSet: { DATE_FORMAT__MESSAGE_CREATED_AT: 'p' } } as any);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return isList(this) ? contentHeight(this) : 0;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return isList(this) ? CLIENT_HEIGHT : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return isList(this) ? CLIENT_HEIGHT : 0;
    });
    vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function (this: Element) {
      return scrollTops.get(this) ?? 0;
    });
    vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation(function (this: Element, value: number) {
      scrollTops.set(this, Math.min(Math.max(0, value), maxScrollTop(this)));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each([
    { mode: 'default', wrapper: undefined },
    { mode: 'StrictMode', wrapper: React.StrictMode },
  ])('in $mode', ({ wrapper }) => {
    it('brings the list down to a message that reports its height on mount when it arrives at the end of a channel with nothing more to load', async () => {
      const { scrollPubSub, loadNext, showMessages } = setup(false, () => Promise.resolve());
      showMessages(messageRange(1, 20));
      const view = render(<MessageList renderMessage={renderMessage} />, { wrapper });
      const list = screen.getByTestId('sendbird-message-list-container');
      await act(async () => { fireEvent.scroll(list); });
      expect(loadNext).toHaveBeenCalledTimes(1);
      scrollPubSub.publish.mockClear();

      showMessages(messageRange(1, 21));
      view.rerender(<MessageList renderMessage={renderMessage} />);

      expect(scrollPubSub.publish).toHaveBeenCalledWith('scroll', { top: 550, lazy: false, animated: false });
    });

    it('keeps the reader in place when the next page lands and its messages report their height on mount', async () => {
      const { scrollPubSub, loadNext, showMessages } = setup(true, () => new Promise(() => {}));
      showMessages(messageRange(1, 20));
      const view = render(<MessageList renderMessage={renderMessage} />, { wrapper });
      const list = screen.getByTestId('sendbird-message-list-container');
      await act(async () => { fireEvent.scroll(list); });
      expect(loadNext).toHaveBeenCalledTimes(1);
      scrollPubSub.publish.mockClear();

      showMessages(messageRange(1, 30));
      view.rerender(<MessageList renderMessage={renderMessage} />);

      expect(list.scrollTop).toBe(500);
      expect(scrollPubSub.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    });

    it('keeps the reader near the top when a page the list could not count on lands and its messages report their height on mount (CLNP-9131)', async () => {
      const { scrollPubSub, loadNext, showMessages } = setup(false, () => new Promise(() => {}));
      showMessages(messageRange(1, 31));
      const view = render(<MessageList renderMessage={renderMessage} />, { wrapper });
      const list = screen.getByTestId('sendbird-message-list-container');
      await act(async () => { fireEvent.scroll(list); });
      expect(loadNext).toHaveBeenCalledTimes(1);
      list.scrollTop = 0;
      await act(async () => { fireEvent.scroll(list); });
      scrollPubSub.publish.mockClear();

      showMessages(messageRange(1, 42));
      view.rerender(<MessageList renderMessage={renderMessage} />);

      expect(list.scrollTop).toBe(0);
      expect(scrollPubSub.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    });
  });
});
