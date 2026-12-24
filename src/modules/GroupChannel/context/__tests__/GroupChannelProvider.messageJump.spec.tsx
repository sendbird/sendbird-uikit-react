import React, { useContext } from 'react';
import { onTestFinished } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useGroupChannelMessages } from '@sendbird/uikit-tools';
import { GroupChannelContext, GroupChannelProvider } from '../GroupChannelProvider';
import { useGroupChannel } from '../hooks/useGroupChannel';

vi.mock('@sendbird/uikit-tools', async () => ({
  ...(await vi.importActual('@sendbird/uikit-tools')),
  useGroupChannelMessages: vi.fn(),
}));

const mockChannel = {
  url: 'test-channel',
  members: [],
  serialize: () => JSON.stringify({ url: 'test-channel' }),
};
const mockSdk = {
  groupChannel: {
    getChannel: vi.fn().mockResolvedValue(mockChannel),
    addGroupChannelHandler: vi.fn(),
    removeGroupChannelHandler: vi.fn(),
  },
};
const mockState = {
  stores: { sdkStore: { sdk: mockSdk, initialized: true } },
  config: {
    logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
    markAsReadScheduler: { push: vi.fn() },
    groupChannel: { replyType: 'NONE', threadReplySelectType: 'PARENT' },
    groupChannelSettings: { enableMessageSearch: true },
    isOnline: true,
    pubSub: { subscribe: () => ({ remove: vi.fn() }) },
  },
};
vi.mock('../../../../lib/Sendbird/context/hooks/useSendbird', () => ({
  __esModule: true,
  default: vi.fn(() => ({ state: mockState })),
}));

const message = (id: number) => ({ messageId: id, createdAt: id * 1000, serialize: () => `message-${id}` });
const newestPage = [message(50), message(51), message(52)];
const target = message(10);
const laterTarget = message(30);
const cachedPage = [message(9), target, message(11)];
const apiPage = [message(8), message(9), target, message(11), message(12)];
const PORTAL_IDS = ['sendbird-dropdown-portal', 'sendbird-emoji-list-portal'];
const FRAME = 16;

let initializedValue: boolean;
let loadedMessages: unknown[];
let hasNextValue: boolean;
const resetWithStartingPoint = vi.fn();
const dataSource = () => ({
  initialized: initializedValue,
  loading: false,
  refreshing: false,
  messages: loadedMessages,
  newMessages: [],
  hasNext: () => hasNextValue,
  hasPrevious: () => true,
  loadPrevious: vi.fn(),
  loadNext: vi.fn(),
  resetNewMessages: vi.fn(),
  resetWithStartingPoint,
});

const latestOptions = () => vi.mocked(useGroupChannelMessages).mock.calls.at(-1)![2];

let channelStore: React.ContextType<typeof GroupChannelContext> = null;

const ScrollHost = () => {
  channelStore = useContext(GroupChannelContext);
  const { state } = useGroupChannel();
  return (
    <div ref={state.scrollRef}>
      {state.messages.map((it) => <div key={it.messageId} data-sb-created-at={it.createdAt} />)}
    </div>
  );
};

const renderProvider = async ({ strict = false, autoscrollMessageOverflowToTop = false } = {}) => {
  const wrapper = ({ children }: { children: React.ReactNode }) => {
    const tree = (
      <GroupChannelProvider channelUrl="test-channel" autoscrollMessageOverflowToTop={autoscrollMessageOverflowToTop}>
        <ScrollHost />
        {children}
      </GroupChannelProvider>
    );
    return strict ? <React.StrictMode>{tree}</React.StrictMode> : tree;
  };
  const view = renderHook(() => useGroupChannel(), { wrapper });
  await waitFor(() => expect(view.result.current.state.currentChannel).toBe(mockChannel));
  initializedValue = true;
  view.rerender();
  await waitFor(() => {
    expect(view.result.current.state.initialized).toBe(true);
    expect(view.result.current.state.currentChannel).toBe(mockChannel);
    expect(view.result.current.state.scrollRef.current).not.toBeNull();
  });
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const publish = vi.spyOn(view.result.current.state.scrollPubSub, 'publish');
  return { ...view, publish };
};

type View = Awaited<ReturnType<typeof renderProvider>>;

const jumpTo = async (view: View, to = target) => {
  await act(async () => {
    await view.result.current.actions.scrollToMessage(to.createdAt, to.messageId);
  });
  view.rerender();
};

const receive = async (messages: unknown[]) => {
  await act(async () => {
    latestOptions().onMessagesReceived(messages as any);
  });
};

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

const respond = async (view: View, messages: unknown[], storedMessages = messages) => {
  await act(async () => {
    const options = latestOptions();
    options.onApiResult?.(null, messages as any);
    loadedMessages = storedMessages;
    options.onMessagesReceived?.(messages as any);
    options.onCollectionEvent?.({ kind: 'initialized', source: 'api', messages: messages as any });
  });
  view.rerender();
};

const failToRespond = async () => {
  await act(async () => {
    const options = latestOptions();
    options.onApiResult?.(new Error('api failed'), []);
    options.onCollectionEvent?.({ kind: 'initialized', source: 'api', messages: [] });
  });
};

const load = (view: View, messages: unknown[]) => {
  loadedMessages = messages;
  view.rerender();
};

const resolveFromNewerCache = () => {
  resetWithStartingPoint.mockImplementationOnce(async () => {
    loadedMessages = newestPage;
    hasNextValue = true;
  });
};

const resolveFromCache = (messages: unknown[]) => {
  resetWithStartingPoint.mockImplementationOnce(async () => {
    loadedMessages = messages;
    hasNextValue = true;
  });
};

const isRendered = (it: { createdAt: number }) => !!document.querySelector(`[data-sb-created-at="${it.createdAt}"]`);

describe('GroupChannelProvider jump to a message that is not loaded (CLNP-8985)', () => {
  beforeEach(() => {
    PORTAL_IDS.forEach((id) => {
      const portal = document.createElement('div');
      portal.id = id;
      document.body.appendChild(portal);
    });
    initializedValue = false;
    loadedMessages = newestPage;
    hasNextValue = false;
    resetWithStartingPoint.mockReset();
    resetWithStartingPoint.mockImplementation(async (startingPoint: number) => {
      const toNewest = startingPoint === Number.MAX_SAFE_INTEGER;
      loadedMessages = toNewest ? newestPage : cachedPage;
      hasNextValue = !toNewest;
    });
    vi.mocked(useGroupChannelMessages).mockImplementation(dataSource as any);
  });

  afterEach(() => {
    vi.useRealTimers();
    PORTAL_IDS.forEach((id) => document.getElementById(id)?.remove());
  });

  it.each([
    ['plain', false],
    ['StrictMode', true],
  ])('stays on the jumped-to messages when the reload result arrives during the jump (%s)', async (_, strict) => {
    const view = await renderProvider({ strict });

    await jumpTo(view);
    await respond(view, apiPage);
    expect(view.result.current.state.animatedMessageId).toBeNull();
    await advance(500);
    await advance(FRAME);

    expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt]]);
    expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
    expect(view.result.current.state.messages).toBe(apiPage);
    expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
  });

  it.each([
    ['plain', false],
    ['StrictMode', true],
  ])('scrolls to the newest messages when messages arrive outside a jump (%s)', async (_, strict) => {
    const view = await renderProvider({ strict });

    await receive([...newestPage, message(53)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it('scrolls to the newest messages again once the jump has finished', async () => {
    const view = await renderProvider();
    await jumpTo(view);
    await respond(view, apiPage);
    await advance(500);
    await advance(FRAME);
    expect(view.result.current.state.animatedMessageId).toBe(target.messageId);

    hasNextValue = false;
    await receive([...apiPage, message(13)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it('scrolls to the newest messages again after the jump fails to load', async () => {
    const view = await renderProvider();
    resetWithStartingPoint.mockRejectedValueOnce(new Error('reset failed'));

    let failure: unknown;
    await act(async () => {
      await view.result.current.actions.scrollToMessage(target.createdAt, target.messageId).catch((error) => {
        failure = error;
      });
    });
    expect(failure).toEqual(new Error('reset failed'));
    await receive([...newestPage, message(53)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it.each([
    ['plain', false],
    ['StrictMode', true],
  ])('restores pointer events and the cursor on the list after the jump fails to load (%s)', async (_, strict) => {
    const view = await renderProvider({ strict });
    const list = view.result.current.state.scrollRef.current!;
    const listParent = list.parentNode as HTMLElement;
    resetWithStartingPoint.mockRejectedValueOnce(new Error('reset failed'));

    await act(async () => {
      await view.result.current.actions.scrollToMessage(target.createdAt, target.messageId).catch(() => {});
    });

    expect(list.style.pointerEvents).toBe('auto');
    expect(listParent.style.cursor).toBe('auto');
  });

  it('keeps a later jump protected when an earlier jump finishes first', async () => {
    const view = await renderProvider();
    await jumpTo(view);
    await advance(300);
    await jumpTo(view, laterTarget);
    await advance(200);

    await receive([...cachedPage, message(12)]);
    await advance(FRAME);

    expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt], [laterTarget.createdAt]]);
    expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());

    await respond(view, apiPage);
    await advance(300);
    await advance(FRAME);
    expect(view.result.current.state.animatedMessageId).toBe(laterTarget.messageId);

    hasNextValue = false;
    await receive([...apiPage, message(13)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it.each([
    ['plain', false],
    ['StrictMode', true],
  ])('scrolls to the jumped-to message when the reload result arrives after the scroll delay (%s)', async (_, strict) => {
    const view = await renderProvider({ strict });
    resolveFromNewerCache();

    await jumpTo(view);
    await advance(500);
    expect(view.result.current.state.animatedMessageId).toBeNull();

    await advance(1000);
    await respond(view, apiPage);
    await advance(FRAME);

    expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt]]);
    expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
    expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
    expect(view.result.current.state.animatedMessageId).toBe(target.messageId);

    hasNextValue = false;
    await receive([...apiPage, message(13)]);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it('scrolls to the newest messages again when the jumped-to message never arrives', async () => {
    const view = await renderProvider();
    resolveFromNewerCache();

    await jumpTo(view);
    await advance(500);
    await advance(10000);
    await receive([...newestPage, message(53)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    expect(view.result.current.state.animatedMessageId).toBeNull();
  });

  it('scrolls to the newest messages again when the jump is still loading at the wait limit', async () => {
    const view = await renderProvider();
    resetWithStartingPoint.mockImplementationOnce(() => new Promise(() => {}));

    await act(async () => {
      view.result.current.actions.scrollToMessage(target.createdAt, target.messageId);
    });
    await advance(10000);
    await receive([...newestPage, message(53)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it('does not scroll to the jumped-to message when it arrives after the wait limit', async () => {
    const view = await renderProvider();
    resolveFromNewerCache();

    await jumpTo(view);
    await advance(10000);
    await respond(view, apiPage);
    await advance(FRAME);

    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();
  });

  it('does not scroll to the jumped-to message when the reload finishes after the wait limit', async () => {
    const view = await renderProvider();
    let finishLoading = () => {};
    resetWithStartingPoint.mockImplementationOnce(() => new Promise<void>((resolve) => {
      finishLoading = () => {
        loadedMessages = cachedPage;
        hasNextValue = true;
        resolve();
      };
    }));

    await act(async () => {
      view.result.current.actions.scrollToMessage(target.createdAt, target.messageId);
    });
    await advance(10000);
    await act(async () => {
      finishLoading();
    });
    await respond(view, apiPage);
    await advance(500);
    await advance(FRAME);

    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();
  });

  it('scrolls to the jumped-to message when it arrives within a frame of the wait limit', async () => {
    const view = await renderProvider();
    resolveFromNewerCache();
    const nextFrame = vi.spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((callback) => setTimeout(() => callback(0), FRAME) as unknown as number);
    onTestFinished(() => nextFrame.mockRestore());

    await jumpTo(view);
    await advance(9995);
    await respond(view, apiPage);
    await advance(5);
    await receive([...apiPage, message(13)]);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
    expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
  });

  it('stops waiting for the jumped-to message once the list is scrolled to the newest messages', async () => {
    const view = await renderProvider();
    resolveFromNewerCache();

    await jumpTo(view);
    await respond(view, apiPage);
    await act(async () => {
      await view.result.current.actions.scrollToBottom();
    });
    await receive([...newestPage, message(53)]);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });

    load(view, cachedPage);
    await advance(500);
    await advance(FRAME);

    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();
  });

  it.each([
    ['plain', false],
    ['StrictMode', true],
  ])('reloads for a later jump to a loaded message while an earlier jump is waiting, and stays on it (%s)', async (_, strict) => {
    const view = await renderProvider({ strict });
    resolveFromNewerCache();
    resolveFromNewerCache();
    const loadedTarget = newestPage[1];

    await jumpTo(view);
    await advance(500);
    await jumpTo(view, loadedTarget);
    expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt], [loadedTarget.createdAt]]);
    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());

    await respond(view, newestPage);
    await advance(500);
    await advance(FRAME);

    expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ lazy: false }));
    expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBe(loadedTarget.messageId);
    expect(isRendered(loadedTarget)).toBe(true);

    hasNextValue = false;
    await receive([...newestPage, message(53)]);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
  });

  it('does not scroll to an earlier jumped-to message after a later jump within the scroll delay', async () => {
    const view = await renderProvider();
    const loadedTarget = cachedPage[2];

    await jumpTo(view);
    await advance(300);
    await jumpTo(view, loadedTarget);
    view.publish.mockClear();
    await advance(200);

    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();

    await respond(view, apiPage);
    await advance(300);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledTimes(1);
    expect(view.result.current.state.animatedMessageId).toBe(loadedTarget.messageId);
    expect(isRendered(loadedTarget)).toBe(true);
  });

  it('does not scroll to an earlier jumped-to message whose server result arrived before a later jump', async () => {
    const view = await renderProvider();
    const laterLoadedTarget = cachedPage[2];

    await jumpTo(view);
    await respond(view, apiPage);
    await advance(300);
    await jumpTo(view, laterLoadedTarget);
    view.publish.mockClear();
    await advance(200);
    await advance(FRAME);

    expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt], [laterLoadedTarget.createdAt]]);
    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();

    await respond(view, apiPage);
    await advance(300);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledTimes(1);
    expect(view.result.current.state.animatedMessageId).toBe(laterLoadedTarget.messageId);
    expect(isRendered(laterLoadedTarget)).toBe(true);
  });

  it('does not scroll to an earlier jumped-to message when a later jump starts before its landing frame', async () => {
    const view = await renderProvider();
    const nextFrame = vi.spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((callback) => setTimeout(() => callback(0), FRAME) as unknown as number);
    onTestFinished(() => nextFrame.mockRestore());
    const laterLoadedTarget = cachedPage[2];

    await jumpTo(view);
    await respond(view, apiPage);
    await advance(500);
    await jumpTo(view, laterLoadedTarget);
    view.publish.mockClear();
    await advance(FRAME);

    expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
    expect(view.result.current.state.animatedMessageId).toBeNull();

    await respond(view, apiPage);
    await advance(500);
    await advance(FRAME);
    expect(view.publish).toHaveBeenCalledTimes(1);
    expect(view.result.current.state.animatedMessageId).toBe(laterLoadedTarget.messageId);
    expect(isRendered(laterLoadedTarget)).toBe(true);
  });

  it('does not mark the jumped-to messages as new with autoscrollMessageOverflowToTop', async () => {
    const view = await renderProvider({ autoscrollMessageOverflowToTop: true });

    await jumpTo(view);
    await respond(view, apiPage);
    expect(view.result.current.state.newMessageIds).toBeUndefined();

    await advance(500);
    await advance(FRAME);
    await receive([...apiPage, message(13)]);
    expect(view.result.current.state.newMessageIds).toEqual([...apiPage, message(13)].map((it) => it.messageId));
  });

  describe('waits for the server result of its own reload (CLNP-9131)', () => {
    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('stays on the cached jumped-to message when the server result arrives after the scroll delay (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });

      await jumpTo(view);
      await advance(500);
      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());

      await advance(1000);
      await respond(view, apiPage);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
      expect(isRendered(target)).toBe(true);
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('does not land on the cached jumped-to message when the server result arrives after the wait limit (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });

      await jumpTo(view);
      await advance(500);
      expect(isRendered(target)).toBe(true);
      await advance(10000);
      await respond(view, apiPage);
      await advance(500);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();
    });

    it('lands only after the server page has replaced the cached page in the store', async () => {
      const view = await renderProvider();
      const nextFrame = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
        callback(0);
        return 0;
      });
      onTestFinished(() => nextFrame.mockRestore());
      const messagesAtScroll: unknown[] = [];
      view.publish.mockImplementation((topic) => {
        if (topic === 'scroll') messagesAtScroll.push(channelStore?.getState().messages);
      });

      await jumpTo(view);
      await advance(500);
      expect(view.result.current.state.messages).toBe(cachedPage);

      await respond(view, apiPage);

      expect(messagesAtScroll).toEqual([apiPage]);
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
    });

    it('does not land on older cached messages before the server result arrives', async () => {
      const view = await renderProvider();
      resolveFromCache([message(3), message(4)]);

      await jumpTo(view);
      await advance(500);
      await advance(1000);
      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();

      await respond(view, apiPage);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
      expect(isRendered(target)).toBe(true);
    });

    it('stops waiting as soon as the server result has no message at or before the target', async () => {
      const view = await renderProvider();
      resolveFromNewerCache();

      await jumpTo(view);
      await advance(500);
      await respond(view, [...newestPage, message(53)]);
      await receive([...newestPage, message(53), message(54)]);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();
      expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('lands on the closest message left when the jumped-to message is deleted before the landing (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });
      const offsetTop = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return Number(this.dataset.sbCreatedAt ?? 0) / 100;
      });
      onTestFinished(() => offsetTop.mockRestore());

      await jumpTo(view);
      await respond(view, apiPage);
      load(view, apiPage.filter((it) => it !== target));
      await advance(500);
      await advance(FRAME);

      expect(isRendered(target)).toBe(false);
      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: message(9).createdAt / 100, lazy: false }));
      expect(view.publish).toHaveBeenCalledTimes(1);

      hasNextValue = false;
      await receive([...apiPage.filter((it) => it !== target), message(13)]);
      await advance(FRAME);
      expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    });

    it.each([
      ['after the cache showed it', 'plain', true, false],
      ['after the cache showed it', 'StrictMode', true, true],
      ['before it was ever shown', 'plain', false, false],
      ['before it was ever shown', 'StrictMode', false, true],
    ])('lands on the closest message left when the jumped-to message is deleted as the server result arrives, %s (%s)', async (_, __, shownFromCache, strict) => {
      const view = await renderProvider({ strict });
      const offsetTop = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return Number(this.dataset.sbCreatedAt ?? 0) / 100;
      });
      onTestFinished(() => offsetTop.mockRestore());
      if (!shownFromCache) resolveFromNewerCache();

      await jumpTo(view);
      expect(isRendered(target)).toBe(shownFromCache);
      await respond(view, apiPage, apiPage.filter((it) => it !== target));
      await advance(500);
      await advance(FRAME);

      expect(isRendered(target)).toBe(false);
      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: message(9).createdAt / 100, lazy: false }));
      expect(view.publish).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('lands once when another server result arrives before the landing frame (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });

      await jumpTo(view);
      await respond(view, apiPage);
      await advance(500);
      await respond(view, apiPage);
      await advance(FRAME);

      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ lazy: false }));
      expect(view.publish).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('stops waiting instead of landing on an unsent message when the server result has nothing at or before the target (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });
      const newerMessages = [message(11), message(12)];
      const failedMessage = { ...message(5), messageId: 0, sender: { userId: 'me' }, sendingStatus: 'failed' };

      await jumpTo(view);
      await respond(view, newerMessages, [...newerMessages, failedMessage]);
      await advance(500);
      await advance(FRAME);

      expect(isRendered(failedMessage)).toBe(true);
      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('lands on the closest sent message rather than an unsent one older than the jumped-to message (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });
      const offsetTop = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return Number(this.dataset.sbCreatedAt ?? 0) / 100;
      });
      onTestFinished(() => offsetTop.mockRestore());
      const serverMessages = apiPage.filter((it) => it !== target);
      const failedMessage = { messageId: 0, createdAt: 9500, sender: { userId: 'me' }, sendingStatus: 'failed', serialize: () => 'failed' };

      await jumpTo(view);
      await respond(view, serverMessages, [...serverMessages, failedMessage]);
      await advance(500);
      await advance(FRAME);

      expect(isRendered(failedMessage)).toBe(true);
      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: message(9).createdAt / 100, lazy: false }));
      expect(view.publish).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('stops waiting when every message at or before the target is deleted before the landing (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });
      const newerMessages = apiPage.filter((it) => it.createdAt > target.createdAt);

      await jumpTo(view);
      await respond(view, apiPage);
      load(view, newerMessages);
      await advance(500);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();

      hasNextValue = false;
      await receive([...newerMessages, message(13)]);
      await advance(FRAME);
      expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('lands on the cached jumped-to message when the server request fails before the cached messages are loaded (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });
      let finishReload = () => {};
      resetWithStartingPoint.mockImplementationOnce(() => new Promise<void>((resolve) => {
        finishReload = resolve;
      }));

      await act(async () => {
        view.result.current.actions.scrollToMessage(target.createdAt, target.messageId);
      });
      await failToRespond();
      await act(async () => {
        loadedMessages = cachedPage;
        hasNextValue = true;
        finishReload();
      });
      view.rerender();
      await advance(500);
      await advance(FRAME);

      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
    });

    it('lands on the cached jumped-to message when the server request fails', async () => {
      const view = await renderProvider();

      await jumpTo(view);
      await advance(500);
      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      await failToRespond();
      await advance(FRAME);

      expect(view.publish).toHaveBeenCalledWith('scroll', expect.objectContaining({ top: 0, lazy: false }));
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);

      hasNextValue = false;
      await receive([...cachedPage, message(12)]);
      await advance(FRAME);
      expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    });

    it('stops waiting when the server request fails and nothing is cached', async () => {
      const view = await renderProvider();
      resolveFromCache([]);

      await jumpTo(view);
      await advance(500);
      await failToRespond();
      await receive([message(53)]);
      await advance(FRAME);

      expect(view.publish).not.toHaveBeenCalledWith('scroll', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBeNull();
      expect(view.publish).toHaveBeenCalledWith('scrollToBottom', { animated: true });
    });

    it.each([
      ['plain', false],
      ['StrictMode', true],
    ])('lands on the jumped-to message when messages that arrived just before the jump were due to scroll to the newest messages on the next frame (%s)', async (_, strict) => {
      const view = await renderProvider({ strict });

      await receive([...newestPage, message(53)]);
      await jumpTo(view);
      await advance(FRAME);
      expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());

      await respond(view, apiPage);
      await advance(500);
      await advance(FRAME);

      expect(resetWithStartingPoint.mock.calls).toEqual([[target.createdAt]]);
      expect(view.publish).not.toHaveBeenCalledWith('scrollToBottom', expect.anything());
      expect(view.result.current.state.animatedMessageId).toBe(target.messageId);
    });
  });
});
