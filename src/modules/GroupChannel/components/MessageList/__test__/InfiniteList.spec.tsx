import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import type { BaseMessage } from '@sendbird/chat/message';
import { InfiniteList } from '../InfiniteList';

const CLIENT_HEIGHT = 500;
const MESSAGE_HEIGHT = 50;

const scrollTops = new WeakMap<Element, number>();
const isList = (element: Element) => element.classList.contains('sendbird-conversation__messages-padding');
const contentHeight = (element: Element) => element.children.length * MESSAGE_HEIGHT;
const maxScrollTop = (element: Element) => Math.max(0, contentHeight(element) - CLIENT_HEIGHT);

const messageRange = (from: number, to: number) => Array.from(
  { length: to - from + 1 },
  (_, index) => ({ messageId: from + index }) as BaseMessage,
);

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
};

const renderList = (
  messages: BaseMessage[],
  wrapper?: React.JSXElementConstructor<{ children: React.ReactNode }>,
  loadNext?: () => Promise<void>,
  hasNext: () => boolean = () => true,
) => {
  const listRef = React.createRef<HTMLDivElement>();
  const scrollPositionRef = { current: 0 };
  const scrollDistanceFromBottomRef = { current: 0 };
  const nextPage = deferred();
  const previousPage = deferred();
  const onLoadNext = vi.fn(loadNext ?? (() => nextPage.promise));
  const onLoadPrevious = vi.fn(() => previousPage.promise);
  const ui = (current: BaseMessage[]) => (
    <InfiniteList
      ref={listRef}
      initDeps={['channel-1']}
      messages={current}
      renderMessage={({ message }) => <div key={message.messageId}>{message.messageId}</div>}
      scrollPositionRef={scrollPositionRef}
      scrollDistanceFromBottomRef={scrollDistanceFromBottomRef}
      onLoadNext={onLoadNext}
      hasNext={hasNext}
      onLoadPrevious={onLoadPrevious}
    />
  );
  const view = render(ui(messages), { wrapper });
  const list = listRef.current!;
  return {
    list,
    onLoadNext,
    onLoadPrevious,
    scrollDistanceFromBottomRef,
    rerender: (current: BaseMessage[]) => view.rerender(ui(current)),
    scrollTo: async (top: number) => {
      list.scrollTop = top;
      await act(async () => { fireEvent.scroll(list); });
    },
  };
};

describe('GroupChannel/InfiniteList scroll position while a page loads (CLNP-9133)', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
      return isList(this) ? contentHeight(this) : 0;
    });
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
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
    it('keeps a scroll made while the next page loads when the list renders again', async () => {
      const { list, onLoadNext, rerender } = renderList(messageRange(1, 20), wrapper);
      await act(async () => { fireEvent.scroll(list); });
      expect(onLoadNext).toHaveBeenCalledTimes(1);

      list.scrollTop = 0;
      rerender(messageRange(1, 20));

      expect(list.scrollTop).toBe(0);
    });

    it('keeps the reader in place and measures the new distance from the bottom when the next page lands', async () => {
      const { list, onLoadNext, rerender, scrollDistanceFromBottomRef } = renderList(messageRange(1, 20), wrapper);
      await act(async () => { fireEvent.scroll(list); });
      expect(onLoadNext).toHaveBeenCalledTimes(1);
      expect(list.scrollTop).toBe(500);
      expect(scrollDistanceFromBottomRef.current).toBe(0);

      rerender(messageRange(1, 30));

      expect(list.scrollTop).toBe(500);
      expect(scrollDistanceFromBottomRef.current).toBe(500);
    });

    it('measures the new distance from the bottom when the next page lands after the loaded messages were replaced by as many others while it loads', async () => {
      const { list, onLoadNext, rerender, scrollDistanceFromBottomRef } = renderList(messageRange(1, 20), wrapper);
      await act(async () => { fireEvent.scroll(list); });
      expect(onLoadNext).toHaveBeenCalledTimes(1);

      rerender(messageRange(2, 21));
      rerender(messageRange(2, 31));

      expect(list.scrollTop).toBe(500);
      expect(scrollDistanceFromBottomRef.current).toBe(500);
    });

    it('keeps the distance from the last scroll when a message arrives at the end of a channel with nothing more to load', async () => {
      const { list, onLoadNext, rerender, scrollDistanceFromBottomRef } = renderList(messageRange(1, 20), wrapper, () => Promise.resolve(), () => false);
      await act(async () => { fireEvent.scroll(list); });
      expect(onLoadNext).toHaveBeenCalledTimes(1);
      expect(scrollDistanceFromBottomRef.current).toBe(0);

      rerender(messageRange(1, 21));

      expect(list.scrollTop).toBe(500);
      expect(scrollDistanceFromBottomRef.current).toBe(0);
    });

    it('keeps the first visible message in place and the distance from the bottom when the previous page lands', async () => {
      const { list, onLoadPrevious, rerender, scrollTo, scrollDistanceFromBottomRef } = renderList(messageRange(11, 30), wrapper);
      await scrollTo(0);
      expect(onLoadPrevious).toHaveBeenCalledTimes(1);
      expect(scrollDistanceFromBottomRef.current).toBe(500);

      rerender(messageRange(1, 30));

      expect(list.scrollTop).toBe(500);
      expect(scrollDistanceFromBottomRef.current).toBe(500);
    });

    it('moves nothing and measures the distance from the bottom again when messages change while the list rests between the top and the bottom', async () => {
      const { list, onLoadNext, onLoadPrevious, rerender, scrollTo, scrollDistanceFromBottomRef } = renderList(messageRange(1, 20), wrapper);
      await scrollTo(250);
      expect(onLoadNext).not.toHaveBeenCalled();
      expect(onLoadPrevious).not.toHaveBeenCalled();
      expect(scrollDistanceFromBottomRef.current).toBe(250);

      rerender(messageRange(1, 21));

      expect(list.scrollTop).toBe(250);
      expect(scrollDistanceFromBottomRef.current).toBe(300);
    });

    describe('at the top of the list (CLNP-9131)', () => {
      it('stays at the top when messages arrive at the end after the list found nothing older to load', async () => {
        const { list, onLoadPrevious, rerender, scrollTo, scrollDistanceFromBottomRef } = renderList(messageRange(1, 31), wrapper);
        onLoadPrevious.mockImplementation(() => Promise.resolve());
        await scrollTo(0);
        expect(onLoadPrevious).toHaveBeenCalledTimes(1);

        rerender(messageRange(1, 42));

        expect(list.scrollTop).toBe(0);
        expect(scrollDistanceFromBottomRef.current).toBe(1600);
      });

      it('keeps the first visible message in place when the previous page lands after messages arrived at the end', async () => {
        const { list, onLoadPrevious, rerender, scrollTo } = renderList(messageRange(11, 30), wrapper);
        await scrollTo(0);
        expect(onLoadPrevious).toHaveBeenCalledTimes(1);

        rerender(messageRange(11, 31));
        expect(list.scrollTop).toBe(0);

        rerender(messageRange(1, 31));
        expect(list.scrollTop).toBe(500);
      });

      it('stays at the top when messages arrive at the end after the loaded messages were replaced by as many others', async () => {
        const { list, onLoadPrevious, rerender, scrollTo } = renderList(messageRange(11, 30), wrapper);
        await scrollTo(0);
        expect(onLoadPrevious).toHaveBeenCalledTimes(1);

        rerender(messageRange(1, 20));
        expect(list.scrollTop).toBe(0);

        rerender(messageRange(1, 21));
        expect(list.scrollTop).toBe(0);
      });

      it.each([
        ['is deleted', messageRange(12, 30)],
        ['is deleted as a message arrives at the end', messageRange(12, 31)],
      ])('keeps the first visible message in place when the previous page lands after the first message %s', async (_, afterDelete) => {
        const { list, onLoadPrevious, rerender, scrollTo } = renderList(messageRange(11, 30), wrapper);
        await scrollTo(0);
        expect(onLoadPrevious).toHaveBeenCalledTimes(1);

        rerender(afterDelete);
        expect(list.scrollTop).toBe(0);

        rerender([...messageRange(2, 10), ...afterDelete]);
        expect(list.scrollTop).toBe(450);
      });
    });
  });
});
