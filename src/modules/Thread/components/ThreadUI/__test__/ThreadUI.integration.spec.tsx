import * as useThreadModule from '../../../context/useThread';
import { ChannelStateTypes, ParentMessageStateTypes, ThreadListStateTypes } from '../../../types';
import { EmojiContainer } from '@sendbird/chat';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import { LocalizationContext } from '../../../../../lib/LocalizationContext';
import ThreadUI from '../index';
import React from 'react';
import '@testing-library/jest-dom/extend-expect';
import type { Mock } from 'vitest';

const mockSendUserMessage = vi.fn();

const mockChannel = {
  url: 'test-channel',
  members: [{ userId: 'test-user-id', nickname: 'user1' }],
  updateUserMessage: vi.fn().mockImplementation(async (message) => mockNewMessage(message)),
  sendUserMessage: mockSendUserMessage,
  isGroupChannel: vi.fn().mockImplementation(() => true),
};

const mockNewMessage = (message) => ({
  messageId: 42,
  message: message ?? 'new message',
});

const mockMessage = {
  messageId: 1,
  message: 'first message',
};

const mockGetMessage = vi.fn().mockResolvedValue(mockMessage);
const mockGetChannel = vi.fn().mockResolvedValue(mockChannel);

const mockState = {
  stores: {
    sdkStore: {
      sdk: {
        getMessage: mockGetMessage,
        groupChannel: {
          getChannel: mockGetChannel,
        },
      },
      initialized: true,
    },
    userStore: { user: { userId: 'test-user-id' } },
  },
  config: {
    logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
    isOnline: true,
    pubSub: {
      publish: vi.fn(),
    },
    groupChannel: {
      enableMention: true,
      enableReactions: true,
      replyType: 'THREAD',
    },
  },
};

vi.mock('../../../../../lib/Sendbird/context/hooks/useSendbird', () => ({
  __esModule: true,
  default: vi.fn(() => ({ state: mockState })),
  useSendbird: vi.fn(() => ({ state: mockState })),
}));

vi.mock('../../../context/useThread');

const mockStringSet = {
  DATE_FORMAT__MESSAGE_CREATED_AT: 'p',
  THREAD__THREAD_REPLY: 'reply',
  THREAD__THREAD_REPLIES: 'replies',
};

const mockLocalizationContext = {
  stringSet: mockStringSet,
};

const defaultMockState = {
  channelUrl: '',
  message: null,
  onHeaderActionClick: undefined,
  onMoveToParentMessage: undefined,
  onBeforeSendUserMessage: undefined,
  onBeforeSendFileMessage: undefined,
  onBeforeSendVoiceMessage: undefined,
  onBeforeSendMultipleFilesMessage: undefined,
  onBeforeDownloadFileMessage: undefined,
  isMultipleFilesMessageEnabled: undefined,
  filterEmojiCategoryIds: undefined,
  currentChannel: undefined,
  allThreadMessages: [
    {
      messageId: 2,
      message: 'threaded message 1',
      isUserMessage: () => true,
    },
  ],
  localThreadMessages: [],
  parentMessage: null,
  channelState: ChannelStateTypes.INITIALIZED,
  parentMessageState: ParentMessageStateTypes.INITIALIZED,
  threadListState: ThreadListStateTypes.INITIALIZED,
  hasMorePrev: false,
  hasMoreNext: false,
  emojiContainer: {} as EmojiContainer,
  isMuted: false,
  isChannelFrozen: false,
  currentUserId: '',
  typingMembers: [],
  nicknamesMap: null,
};

const defaultMockActions = {
  fetchPrevThreads: vi.fn((callback) => {
    callback();
    return Promise.resolve();
  }),
  fetchNextThreads: vi.fn((callback) => {
    callback();
    return Promise.resolve();
  }),
};

describe('ThreadUI Integration Tests', () => {
  const mockUseThread = useThreadModule.default as Mock;

  const renderComponent = (mockState = {}, mockActions = {}) => {
    mockUseThread.mockReturnValue({
      state: { ...defaultMockState, ...mockState },
      actions: { ...defaultMockActions, ...mockActions },
    });

    return render(
      <LocalizationContext.Provider value={mockLocalizationContext as any}>
        <ThreadUI/>
      </LocalizationContext.Provider>,
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('display initial state correctly', async () => {
    await act(async () => {
      renderComponent(
        {
          parentMessage: {
            messageId: 1,
            message: 'parent message',
            isUserMessage: () => true,
            isTextMessage: true,
            createdAt: 0,
            sender: {
              userId: 'test-user-id',
            },
          },
        },
      );
    });

    expect(screen.getByText('parent message')).toBeInTheDocument();
    expect(screen.getByText('threaded message 1')).toBeInTheDocument();
  });

  it('shows the reply count once the parent is initialized', async () => {
    await act(async () => {
      renderComponent({
        parentMessage: {
          messageId: 1,
          message: 'parent message',
          isUserMessage: () => true,
          isTextMessage: true,
          createdAt: 0,
          sender: { userId: 'test-user-id' },
        },
        parentMessageState: ParentMessageStateTypes.INITIALIZED,
      });
    });

    // defaultMockState has 1 threaded message → "1 reply".
    expect(screen.getByText('1 reply')).toBeInTheDocument();
  });

  it('does not show a stale reply count while the parent is not yet initialized (thread switch)', async () => {
    // On a thread switch the previous thread's replies linger in the store until the new collection
    // mirrors; the parent is loading, so the count must be gated off (no stale "1 reply").
    await act(async () => {
      renderComponent({
        parentMessage: null,
        parentMessageState: ParentMessageStateTypes.LOADING,
        // allThreadMessages still holds the previous thread's reply (from defaultMockState).
      });
    });

    expect(screen.queryByText('1 reply')).not.toBeInTheDocument();
  });

  it('fetchPrevThread is correctly called when scroll is top', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
      getThreadedMessagesByTimestamp: () => ({
        parentMessage,
        threadedMessages: [
          { messageId: 3, message: 'threaded message -1', isUserMessage: () => true },
          { messageId: 4, message: 'threaded message 0', isUserMessage: () => true },
        ],
      }),
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          hasMorePrev: true,
        },
      );

      container = result.container;
    });

    const scrollContainer = container.getElementsByClassName('sendbird-thread-ui--scroll')[0];
    fireEvent.scroll(scrollContainer, { target: { scrollY: -1 } });

    await waitFor(() => {
      expect(defaultMockActions.fetchPrevThreads).toBeCalledTimes(1);
    });
  });

  it('does not crash when fetchPrevThreads rejects during scroll to top', async () => {
    let container;
    const fetchPrevThreads = vi.fn(() => Promise.reject(new Error('fetch failed')));
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        { parentMessage, hasMorePrev: true },
        { fetchPrevThreads },
      );

      container = result.container;
    });

    const scrollContainer = container.getElementsByClassName('sendbird-thread-ui--scroll')[0];
    fireEvent.scroll(scrollContainer, { target: { scrollY: -1 } });

    await waitFor(() => {
      expect(fetchPrevThreads).toBeCalledTimes(1);
    });
    expect(screen.getByText('threaded message 1')).toBeInTheDocument();
  });

  it('fetchNextThreads is correctly called when scroll is bottom', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
      getThreadedMessagesByTimestamp: () => ({
        parentMessage,
        threadedMessages: [
          { messageId: 3, message: 'threaded message -1', isUserMessage: () => true },
          { messageId: 4, message: 'threaded message 0', isUserMessage: () => true },
        ],
      }),
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          hasMoreNext: true,
        },
      );

      container = result.container;
    });

    const scrollContainer = container.getElementsByClassName('sendbird-thread-ui--scroll')[0];
    fireEvent.scroll(scrollContainer, { target: { scrollY: scrollContainer.scrollHeight + 1 } });

    await waitFor(() => {
      expect(defaultMockActions.fetchNextThreads).toBeCalledTimes(1);
    });
  });

  it('show proper placeholder when ParentMessageStateTypes is NIL', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          parentMessageState: ParentMessageStateTypes.NIL,
        },
      );

      container = result.container;
    });

    await waitFor(() => {
      const placeholder = container.getElementsByClassName('placeholder-nil')[0];
      expect(placeholder).not.toBe(undefined);
    });

  });

  it('show proper placeholder when ParentMessageStateTypes is LOADING', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          parentMessageState: ParentMessageStateTypes.LOADING,
        },
      );

      container = result.container;
    });

    await waitFor(() => {
      const placeholder = container.getElementsByClassName('placeholder-loading')[0];
      expect(placeholder).not.toBe(undefined);
    });

  });

  it('show proper placeholder when ParentMessageStateTypes is INVALID', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          parentMessageState: ParentMessageStateTypes.INVALID,
        },
      );

      container = result.container;
    });

    await waitFor(() => {
      const placeholder = container.getElementsByClassName('placeholder-invalid')[0];
      expect(placeholder).not.toBe(undefined);
    });
  });

  it('show proper placeholder when ThreadListState is LOADING', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          threadListState: ThreadListStateTypes.LOADING,
        },
      );

      container = result.container;
    });

    await waitFor(() => {
      const placeholder = container.getElementsByClassName('placeholder-loading')[0];
      expect(placeholder).not.toBe(undefined);
    });
  });

  it('show proper placeholder when ThreadListState is INVALID', async () => {
    let container;
    const parentMessage = {
      messageId: 1,
      message: 'parent message',
      isUserMessage: () => true,
      isTextMessage: true,
      createdAt: 0,
      sender: {
        userId: 'test-user-id',
      },
    };

    await act(async () => {
      const result = renderComponent(
        {
          parentMessage,
          threadListState: ThreadListStateTypes.INVALID,
        },
      );

      container = result.container;
    });

    await waitFor(() => {
      const placeholder = container.getElementsByClassName('placeholder-invalid')[0];
      expect(placeholder).not.toBe(undefined);
    });
  });

});

describe('ThreadUI loading more replies of a thread (CLNP-8988)', () => {
  const PAGE_SIZE = 25;
  const REPLY_HEIGHT = 40;
  const mockUseThread = useThreadModule.default as Mock;
  const panel = { height: 0, growsWithContent: false, hidden: false };
  const scrollIntoView = vi.fn();

  const makeParent = (messageId: number) => ({
    messageId,
    message: `parent message ${messageId}`,
    isUserMessage: () => true,
    isTextMessage: true,
    createdAt: 0,
    sender: { userId: 'test-user-id' },
  });
  const makeReply = (n: number) => ({ messageId: 100 + n, message: `reply ${n}`, createdAt: n, isUserMessage: () => true });

  const isThreadScroll = (el: Element) => el.classList.contains('sendbird-thread-ui--scroll');
  const repliesHeight = (el: Element) => el.querySelectorAll('.sendbird-thread-list-item').length * REPLY_HEIGHT;
  const panelHeight = (el: Element) => {
    if (!isThreadScroll(el) || panel.hidden) return 0;
    return panel.growsWithContent ? repliesHeight(el) : panel.height;
  };
  const threadScroll = (view: RenderResult) => view.container.querySelector('.sendbird-thread-ui--scroll') as HTMLElement;
  const replyItem = (text: string) => screen.getByText(text).closest('.sendbird-thread-list-item');
  const wait = (ms: number) => act(async () => {
    await new Promise((resolve) => { setTimeout(resolve, ms); });
  });
  const flush = () => wait(0);

  const renderThread = ({
    total,
    holdFetches = false,
    failFetches = false,
    openAt,
    state = {},
    wrapper,
  }: {
    total: number;
    holdFetches?: boolean;
    failFetches?: boolean;
    openAt?: number;
    state?: Record<string, unknown>;
    wrapper?: React.JSXElementConstructor<{ children: React.ReactNode }>;
  }) => {
    let parentMessage = makeParent(1);
    let all: ReturnType<typeof makeReply>[] = [];
    let loaded: ReturnType<typeof makeReply>[] = [];
    let openingReply: ReturnType<typeof makeReply> | null = null;
    let hasMorePrev = false;
    let hasMoreNext = false;
    let view: RenderResult | undefined;
    let visit = 0;
    const held: Array<() => void> = [];
    const seed = (count: number, at?: number) => {
      visit += 1;
      all = Array.from({ length: count }, (_, i) => makeReply(i + 1));
      if (at) {
        const index = at - 1;
        const start = Math.max(0, index - PAGE_SIZE);
        const end = Math.min(count, index + 1 + PAGE_SIZE);
        loaded = all.slice(start, end);
        openingReply = all[index];
        hasMorePrev = index - start >= PAGE_SIZE;
        hasMoreNext = end - (index + 1) >= PAGE_SIZE;
      } else {
        loaded = all.slice(Math.max(0, count - PAGE_SIZE));
        openingReply = null;
        hasMorePrev = loaded.length >= PAGE_SIZE;
        hasMoreNext = false;
      }
    };
    const waitForFetch = () => new Promise<void>((resolve) => {
      if (holdFetches) held.push(resolve);
      else resolve();
    });
    const localization = {
      stringSet: { ...mockStringSet, DATE_FORMAT__THREAD_LIST__DATE_SEPARATOR: 'MMM dd, yyyy' },
    };
    const ui = () => (
      <LocalizationContext.Provider value={localization as any}>
        <ThreadUI />
      </LocalizationContext.Provider>
    );
    const fetchPrevThreads = vi.fn(async (callback?: (messages: unknown[]) => void) => {
      const requested = { visit, all, loaded };
      await waitForFetch();
      if (failFetches) return;
      const isSameVisit = requested.visit === visit;
      const thread = isSameVisit ? { all, loaded } : requested;
      const firstIndex = thread.all.indexOf(thread.loaded[0]);
      const page = thread.all.slice(Math.max(0, firstIndex - PAGE_SIZE), Math.max(0, firstIndex));
      if (page.length > 0 && isSameVisit) {
        hasMorePrev = page.length >= PAGE_SIZE;
        loaded = [...page, ...loaded];
        view?.rerender(ui());
      }
      callback?.(page);
    });
    const fetchNextThreads = vi.fn(async (callback?: (messages: unknown[]) => void) => {
      const requested = { visit, all, loaded };
      await waitForFetch();
      if (failFetches) return;
      const isSameVisit = requested.visit === visit;
      const thread = isSameVisit ? { all, loaded } : requested;
      const lastIndex = thread.all.indexOf(thread.loaded[thread.loaded.length - 1]);
      const page = thread.all.slice(lastIndex + 1, lastIndex + 1 + PAGE_SIZE);
      if (isSameVisit) {
        hasMoreNext = page.length >= PAGE_SIZE;
        loaded = [...loaded, ...page];
        view?.rerender(ui());
      }
      callback?.(page);
    });
    mockUseThread.mockImplementation(() => ({
      state: {
        ...defaultMockState,
        parentMessage,
        message: openingReply ?? parentMessage,
        allThreadMessages: loaded,
        hasMorePrev,
        hasMoreNext,
        ...state,
      },
      actions: { ...defaultMockActions, fetchPrevThreads, fetchNextThreads },
    }));
    seed(total, openAt);
    view = render(ui(), { wrapper });
    return {
      view,
      fetchPrevThreads,
      fetchNextThreads,
      releaseFetches: () => held.splice(0).forEach((resolve) => resolve()),
      releaseFirstFetch: () => held.shift()?.(),
      switchThread: (messageId: number, count: number, at?: number) => {
        parentMessage = makeParent(messageId);
        seed(count, at);
        view?.rerender(ui());
      },
      appendReplies: (count: number) => {
        const added = Array.from({ length: count }, (_, i) => makeReply(all.length + i + 1));
        all = [...all, ...added];
        loaded = [...loaded, ...added];
        view?.rerender(ui());
      },
    };
  };

  beforeEach(() => {
    panel.height = 0;
    panel.growsWithContent = false;
    panel.hidden = false;
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return isThreadScroll(this) && !panel.hidden ? repliesHeight(this) : 0;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
      return panelHeight(this);
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return panelHeight(this);
    });
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  describe.each([
    { mode: 'default', wrapper: undefined },
    { mode: 'StrictMode', wrapper: React.StrictMode },
  ])('in $mode', ({ wrapper }) => {
    it('loads earlier replies until they fill the panel and leaves the view at the top', async () => {
      panel.height = 2500;
      const { view, fetchPrevThreads } = renderThread({ total: 100, wrapper });

      await waitFor(() => expect(screen.getByText('reply 26')).toBeInTheDocument());
      await flush();
      expect(screen.queryByText('reply 25')).not.toBeInTheDocument();
      expect(fetchPrevThreads).toHaveBeenCalledTimes(2);
      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(threadScroll(view).scrollTop).toBe(0);
    });

    it('loads earlier replies when the wheel scrolls up at the top and keeps the first reply in place', async () => {
      panel.height = 500;
      const { view, fetchPrevThreads } = renderThread({ total: 100, wrapper });
      const firstReplyBeforeLoad = replyItem('reply 76');

      fireEvent.wheel(threadScroll(view), { deltaY: -100 });

      await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
      await flush();
      expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.contexts).toEqual([firstReplyBeforeLoad]);
    });

    it('fills the panel with later replies for a thread opened from an early reply, without moving the view', async () => {
      panel.height = 2500;
      const { view, fetchPrevThreads, fetchNextThreads } = renderThread({ total: 100, openAt: 1, wrapper });
      const scrollIntoViewCallsOnOpen = scrollIntoView.mock.calls.length;

      await waitFor(() => expect(screen.getByText('reply 76')).toBeInTheDocument());
      await flush();
      expect(screen.queryByText('reply 77')).not.toBeInTheDocument();
      expect(fetchNextThreads).toHaveBeenCalledTimes(2);
      expect(fetchPrevThreads).not.toHaveBeenCalled();
      expect(scrollIntoView).toHaveBeenCalledTimes(scrollIntoViewCallsOnOpen);
      expect(threadScroll(view).scrollTop).toBe(0);
    });

    it('stops auto-loading after a load fails, while the wheel at the top still retries', async () => {
      panel.height = 2500;
      const { view, fetchPrevThreads } = renderThread({ total: 100, failFetches: true, wrapper });

      await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
      await wait(50);
      expect(fetchPrevThreads).toHaveBeenCalledTimes(1);

      fireEvent.wheel(threadScroll(view), { deltaY: -100 });
      await flush();
      expect(fetchPrevThreads).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['from its parent', 40, undefined, 'reply 1'],
      ['from a reply', 100, 1, 'reply 51'],
    ])('keeps the view still while filling a thread opened %s after another thread was scrolled', async (_, total, openAt, lastFilledReply) => {
      panel.height = 1100;
      const { view, switchThread } = renderThread({ total: 30, wrapper });
      await waitFor(() => expect(screen.getByText('reply 1')).toBeInTheDocument());
      await flush();
      fireEvent.scroll(threadScroll(view));

      switchThread(2, total, openAt);
      await waitFor(() => expect(screen.getByText(lastFilledReply)).toBeInTheDocument());
      await flush();
      expect(threadScroll(view).scrollTop).toBe(0);
    });
  });

  it('stops filling a thread opened from a reply once the latest reply is loaded, without filling earlier replies', async () => {
    panel.height = 2500;
    const { fetchPrevThreads, fetchNextThreads } = renderThread({ total: 60, openAt: 30 });

    await waitFor(() => expect(screen.getByText('reply 60')).toBeInTheDocument());
    await flush();
    expect(fetchNextThreads).toHaveBeenCalledTimes(1);
    expect(fetchPrevThreads).not.toHaveBeenCalled();
    expect(screen.queryByText('reply 4')).not.toBeInTheDocument();
  });

  it('stops filling a thread opened from a reply after a load of later replies fails', async () => {
    panel.height = 2500;
    const { fetchNextThreads } = renderThread({ total: 100, openAt: 1, failFetches: true });

    await waitFor(() => expect(fetchNextThreads).toHaveBeenCalledTimes(1));
    await wait(50);
    expect(fetchNextThreads).toHaveBeenCalledTimes(1);
  });

  it('does not auto-load earlier replies of a thread opened from a reply, while the wheel at the top still loads them', async () => {
    panel.height = 2500;
    const { view, fetchPrevThreads } = renderThread({ total: 100, openAt: 100 });

    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
    expect(threadScroll(view).scrollTop).toBe(0);

    fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
  });

  it('does not load earlier replies while the replies overflow the panel', async () => {
    panel.height = 500;
    const { fetchPrevThreads } = renderThread({ total: 100 });

    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
    expect(screen.queryByText('reply 75')).not.toBeInTheDocument();
  });

  it('does not load earlier replies when every reply is already loaded', async () => {
    panel.height = 2500;
    const { view, fetchPrevThreads } = renderThread({ total: 10 });

    fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
  });

  it('does not load earlier replies while the panel is hidden', async () => {
    panel.hidden = true;
    const { fetchPrevThreads } = renderThread({ total: 100 });

    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
  });

  it('stops after one page when the panel grows with its replies', async () => {
    panel.growsWithContent = true;
    const { fetchPrevThreads } = renderThread({ total: 100 });

    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('reply 50')).not.toBeInTheDocument();
  });

  it('asks once when the earliest page comes back empty and does not move the view', async () => {
    panel.height = 2500;
    const { view, fetchPrevThreads } = renderThread({ total: PAGE_SIZE });

    await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
    await flush();
    fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    fireEvent.scroll(threadScroll(view));
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does not move the view when scrolling to the top brings back an empty page, and does not ask again', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads } = renderThread({ total: PAGE_SIZE });

    fireEvent.scroll(threadScroll(view));
    await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
    await flush();
    expect(scrollIntoView).not.toHaveBeenCalled();

    fireEvent.scroll(threadScroll(view));
    fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
  });

  it('asks again after switching to another thread', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads, switchThread } = renderThread({ total: PAGE_SIZE });
    fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
    await flush();

    switchThread(2, 100);
    fireEvent.wheel(threadScroll(view), { deltaY: -100 });

    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    expect(fetchPrevThreads).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['loads them on its own when they fit the panel', 2500, false],
    ['loads them when the wheel scrolls up at the top', 500, true],
  ])('after reopening a thread that grew since its earliest page came back empty, %s', async (_, height, useWheel) => {
    panel.height = height;
    const { view, fetchPrevThreads, switchThread } = renderThread({ total: PAGE_SIZE });
    if (useWheel) fireEvent.wheel(threadScroll(view), { deltaY: -100 });
    await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
    await flush();

    switchThread(2, 7);
    await flush();
    switchThread(1, 40);
    if (useWheel) fireEvent.wheel(threadScroll(view), { deltaY: -100 });

    await waitFor(() => expect(screen.getByText('reply 15')).toBeInTheDocument());
  });

  it('shows replies that arrive after the earliest page came back empty without asking for earlier ones again', async () => {
    panel.height = 2500;
    const { fetchPrevThreads, appendReplies } = renderThread({ total: PAGE_SIZE });
    await waitFor(() => expect(fetchPrevThreads).toHaveBeenCalledTimes(1));
    await flush();

    appendReplies(3);
    await flush();
    expect(screen.getByText('reply 28')).toBeInTheDocument();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
  });

  it('does not load earlier replies when the wheel scrolls down or the panel is not at the top', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads } = renderThread({ total: 100 });
    const scroller = threadScroll(view);

    fireEvent.wheel(scroller, { deltaY: 100 });
    scroller.scrollTop = 200;
    fireEvent.wheel(scroller, { deltaY: -100 });
    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
  });

  it('loads earlier replies when a touch drags down at the top, but not when it drags up', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads } = renderThread({ total: 100 });
    const scroller = threadScroll(view);

    fireEvent.touchStart(scroller, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(scroller, { touches: [{ clientY: 40 }] });
    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();

    fireEvent.touchStart(scroller, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(scroller, { touches: [{ clientY: 160 }] });
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
  });

  it('asks once while a load is in flight', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads, releaseFetches } = renderThread({ total: 100, holdFetches: true });
    const scroller = threadScroll(view);

    fireEvent.wheel(scroller, { deltaY: -100 });
    fireEvent.scroll(scroller);
    fireEvent.scroll(scroller);
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);

    releaseFetches();
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);
  });

  it('loads earlier replies of a newly opened thread while a load of the previous thread is in flight', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads, switchThread, releaseFetches } = renderThread({ total: 100, holdFetches: true });
    const scroller = threadScroll(view);
    fireEvent.scroll(scroller);
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);

    switchThread(2, 100);
    fireEvent.scroll(scroller);
    expect(fetchPrevThreads).toHaveBeenCalledTimes(2);

    releaseFetches();
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
  });

  it('auto-loads a newly opened thread while a load of the previous thread is in flight', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads, switchThread, releaseFetches } = renderThread({ total: 100, holdFetches: true });
    fireEvent.scroll(threadScroll(view));
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);

    panel.height = 2500;
    switchThread(2, 100);
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(2);

    releaseFetches();
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
  });

  it('still asks once in a newly opened thread after the load of the previous thread settles', async () => {
    panel.height = 500;
    const { view, fetchPrevThreads, switchThread, releaseFirstFetch } = renderThread({ total: 100, holdFetches: true });
    const scroller = threadScroll(view);
    fireEvent.scroll(scroller);
    switchThread(2, 100);
    fireEvent.scroll(scroller);
    expect(fetchPrevThreads).toHaveBeenCalledTimes(2);

    releaseFirstFetch();
    await flush();
    fireEvent.scroll(scroller);
    fireEvent.wheel(scroller, { deltaY: -100 });
    expect(fetchPrevThreads).toHaveBeenCalledTimes(2);
  });

  it('auto-loads a newly opened thread even when the panel grew since the previous thread', async () => {
    panel.height = 1500;
    const { fetchPrevThreads, switchThread } = renderThread({ total: 30 });
    await waitFor(() => expect(screen.getByText('reply 1')).toBeInTheDocument());
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(1);

    panel.height = 2500;
    switchThread(2, 100);

    await waitFor(() => expect(screen.getByText('reply 26')).toBeInTheDocument());
    await flush();
    expect(fetchPrevThreads).toHaveBeenCalledTimes(3);
  });

  it('opens an overflowing thread at the top after another thread was scrolled', async () => {
    panel.height = 900;
    const { view, switchThread } = renderThread({ total: 24 });
    fireEvent.scroll(threadScroll(view));

    switchThread(2, 100);
    await flush();
    expect(screen.getByText('reply 76')).toBeInTheDocument();
    expect(threadScroll(view).scrollTop).toBe(0);
  });

  it.each([
    ['from its parent', undefined],
    ['from a reply', 1],
  ])('fills the panel again when a thread opened %s is reopened unchanged after another thread', async (_, openAt) => {
    panel.height = 1500;
    const { fetchPrevThreads, fetchNextThreads, switchThread } = renderThread({ total: 100, openAt });
    const fetchToFill = openAt ? fetchNextThreads : fetchPrevThreads;
    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    await flush();
    expect(fetchToFill).toHaveBeenCalledTimes(1);

    switchThread(2, 10);
    await flush();
    switchThread(1, 100, openAt);

    await waitFor(() => expect(screen.getByText('reply 51')).toBeInTheDocument());
    await flush();
    expect(fetchToFill).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['the thread list is loading', { threadListState: ThreadListStateTypes.LOADING }],
    ['the parent message is loading', { parentMessageState: ParentMessageStateTypes.LOADING }],
  ])('does not auto-load while %s', async (_, state) => {
    panel.height = 2500;
    const { fetchPrevThreads } = renderThread({ total: 100, state });

    await flush();
    expect(fetchPrevThreads).not.toHaveBeenCalled();
  });
});
