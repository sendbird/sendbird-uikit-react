import { renderHook, act } from '@testing-library/react';
import { useTypingLifecycle } from '../useTypingLifecycle';
import { rejectionsDuring } from '../../utils/testMocks/rejections';

const makeChannel = (url = 'channel-a') => ({
  url,
  startTyping: vi.fn(),
  endTyping: vi.fn(),
});

const makeLogger = () => ({
  info: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
});

const connectionRequired = () => new Error('Connection is required.');

describe('useTypingLifecycle', () => {
  it('startTyping calls channel.startTyping', () => {
    const channel = makeChannel();
    const { result } = renderHook(() => useTypingLifecycle(channel));

    act(() => result.current.startTyping());

    expect(channel.startTyping).toHaveBeenCalledTimes(1);
    expect(channel.endTyping).not.toHaveBeenCalled();
  });

  it('stopTyping calls channel.endTyping', () => {
    const channel = makeChannel();
    const { result } = renderHook(() => useTypingLifecycle(channel));

    act(() => result.current.startTyping());
    act(() => result.current.stopTyping());

    expect(channel.endTyping).toHaveBeenCalledTimes(1);
  });

  it('calls endTyping on unmount when typing was active', () => {
    const channel = makeChannel();
    const { result, unmount } = renderHook(() => useTypingLifecycle(channel));

    act(() => result.current.startTyping());
    unmount();

    expect(channel.endTyping).toHaveBeenCalledTimes(1);
  });

  it('does not call endTyping on unmount when typing was never active', () => {
    const channel = makeChannel();
    const { unmount } = renderHook(() => useTypingLifecycle(channel));

    unmount();

    expect(channel.endTyping).not.toHaveBeenCalled();
  });

  it('does not duplicate endTyping when stopTyping called before unmount', () => {
    const channel = makeChannel();
    const { result, unmount } = renderHook(() => useTypingLifecycle(channel));

    act(() => result.current.startTyping());
    act(() => result.current.stopTyping());
    unmount();

    expect(channel.endTyping).toHaveBeenCalledTimes(1);
  });

  it('calls endTyping on previous channel when channel changes', () => {
    const channelA = makeChannel('a');
    const channelB = makeChannel('b');

    const { result, rerender } = renderHook(
      ({ channel }) => useTypingLifecycle(channel),
      { initialProps: { channel: channelA } },
    );

    act(() => result.current.startTyping());
    expect(channelA.startTyping).toHaveBeenCalledTimes(1);

    rerender({ channel: channelB });

    expect(channelA.endTyping).toHaveBeenCalledTimes(1);
    expect(channelB.endTyping).not.toHaveBeenCalled();
  });

  it('calls endTyping when active toggles to false', () => {
    const channel = makeChannel();

    const { result, rerender } = renderHook(
      ({ active }) => useTypingLifecycle(channel, active),
      { initialProps: { active: true } },
    );

    act(() => result.current.startTyping());
    rerender({ active: false });

    expect(channel.endTyping).toHaveBeenCalledTimes(1);
  });

  it('does not call endTyping when active toggles to false without typing', () => {
    const channel = makeChannel();

    const { rerender } = renderHook(
      ({ active }) => useTypingLifecycle(channel, active),
      { initialProps: { active: true } },
    );

    rerender({ active: false });

    expect(channel.endTyping).not.toHaveBeenCalled();
  });

  it('handles null channel gracefully', () => {
    const { result, unmount } = renderHook(() => useTypingLifecycle(null));

    expect(() => {
      act(() => result.current.startTyping());
      act(() => result.current.stopTyping());
      unmount();
    }).not.toThrow();
  });

  describe('same-URL channel re-instantiation', () => {
    it('cleans up on the latest instance when typing starts after re-instantiation', () => {
      const original = makeChannel('a');
      const refreshed = makeChannel('a');

      const { result, rerender, unmount } = renderHook(
        ({ channel }) => useTypingLifecycle(channel),
        { initialProps: { channel: original } },
      );

      rerender({ channel: refreshed });
      act(() => result.current.startTyping());

      expect(refreshed.startTyping).toHaveBeenCalledTimes(1);
      expect(original.startTyping).not.toHaveBeenCalled();

      unmount();

      expect(refreshed.endTyping).toHaveBeenCalledTimes(1);
      expect(original.endTyping).not.toHaveBeenCalled();
    });

    it('cleans up on the original instance if typing started before re-instantiation', () => {
      const original = makeChannel('a');
      const refreshed = makeChannel('a');

      const { result, rerender, unmount } = renderHook(
        ({ channel }) => useTypingLifecycle(channel),
        { initialProps: { channel: original } },
      );

      act(() => result.current.startTyping());
      rerender({ channel: refreshed });
      unmount();

      expect(original.endTyping).toHaveBeenCalledTimes(1);
      expect(refreshed.endTyping).not.toHaveBeenCalled();
    });

    it('uses the latest instance for endTyping when typing is restarted after re-instantiation', () => {
      const original = makeChannel('a');
      const refreshed = makeChannel('a');

      const { result, rerender, unmount } = renderHook(
        ({ channel }) => useTypingLifecycle(channel),
        { initialProps: { channel: original } },
      );

      act(() => result.current.startTyping());
      rerender({ channel: refreshed });
      act(() => result.current.startTyping());
      unmount();

      expect(original.startTyping).toHaveBeenCalledTimes(1);
      expect(refreshed.startTyping).toHaveBeenCalledTimes(1);
      // endTyping should hit only the refreshed instance (the most recent
      // startTyping target), not the original.
      expect(original.endTyping).not.toHaveBeenCalled();
      expect(refreshed.endTyping).toHaveBeenCalledTimes(1);
    });
  });

  describe('when a typing request fails', () => {
    it('logs a startTyping rejection and still sends endTyping on unmount', async () => {
      const channel = makeChannel();
      const error = connectionRequired();
      channel.startTyping.mockRejectedValue(error);
      const logger = makeLogger();
      const { result, unmount } = renderHook(() => useTypingLifecycle(channel, true, logger));

      act(() => result.current.startTyping());

      await vi.waitFor(() => {
        expect(logger.warning).toHaveBeenCalledWith('useTypingLifecycle: startTyping failed', { error });
      });

      unmount();

      expect(channel.endTyping).toHaveBeenCalledTimes(1);
    });

    it('logs an endTyping rejection from stopTyping and does not resend endTyping on unmount', async () => {
      const channel = makeChannel();
      const error = connectionRequired();
      channel.endTyping.mockRejectedValue(error);
      const logger = makeLogger();
      const { result, unmount } = renderHook(() => useTypingLifecycle(channel, true, logger));

      act(() => result.current.startTyping());
      act(() => result.current.stopTyping());

      await vi.waitFor(() => {
        expect(logger.warning).toHaveBeenCalledWith('useTypingLifecycle: endTyping failed', { error });
      });

      unmount();

      expect(channel.endTyping).toHaveBeenCalledTimes(1);
    });

    it('logs an endTyping rejection from the cleanup when the channel changes', async () => {
      const channelA = makeChannel('a');
      const channelB = makeChannel('b');
      const error = connectionRequired();
      channelA.endTyping.mockRejectedValue(error);
      const logger = makeLogger();
      const { result, rerender } = renderHook(
        ({ channel }) => useTypingLifecycle(channel, true, logger),
        { initialProps: { channel: channelA } },
      );

      act(() => result.current.startTyping());
      rerender({ channel: channelB });

      await vi.waitFor(() => {
        expect(logger.warning).toHaveBeenCalledWith('useTypingLifecycle: endTyping failed', { error });
      });
      expect(channelA.endTyping).toHaveBeenCalledTimes(1);
      expect(channelB.endTyping).not.toHaveBeenCalled();
    });

    it('logs an endTyping rejection from the cleanup when active toggles to false', async () => {
      const channel = makeChannel();
      const error = connectionRequired();
      channel.endTyping.mockRejectedValue(error);
      const logger = makeLogger();
      const { result, rerender } = renderHook(
        ({ active }) => useTypingLifecycle(channel, active, logger),
        { initialProps: { active: true } },
      );

      act(() => result.current.startTyping());
      rerender({ active: false });

      await vi.waitFor(() => {
        expect(logger.warning).toHaveBeenCalledWith('useTypingLifecycle: endTyping failed', { error });
      });
      expect(channel.endTyping).toHaveBeenCalledTimes(1);
    });

    it('logs an endTyping rejection from the cleanup on unmount', async () => {
      const channel = makeChannel();
      const error = connectionRequired();
      channel.endTyping.mockRejectedValue(error);
      const logger = makeLogger();
      const { result, unmount } = renderHook(() => useTypingLifecycle(channel, true, logger));

      act(() => result.current.startTyping());
      unmount();

      await vi.waitFor(() => {
        expect(logger.warning).toHaveBeenCalledWith('useTypingLifecycle: endTyping failed', { error });
      });
      expect(channel.endTyping).toHaveBeenCalledTimes(1);
    });

    it('logs a cleanup endTyping rejection with the logger from the latest render', async () => {
      const channel = makeChannel();
      const error = connectionRequired();
      channel.endTyping.mockRejectedValue(error);
      const previousLogger = makeLogger();
      const latestLogger = makeLogger();
      const { result, rerender, unmount } = renderHook(
        ({ logger }) => useTypingLifecycle(channel, true, logger),
        { initialProps: { logger: previousLogger } },
      );

      act(() => result.current.startTyping());
      rerender({ logger: latestLogger });

      expect(channel.endTyping).not.toHaveBeenCalled();

      unmount();

      await vi.waitFor(() => {
        expect(latestLogger.warning).toHaveBeenCalledWith('useTypingLifecycle: endTyping failed', { error });
      });
      expect(previousLogger.warning).not.toHaveBeenCalled();
      expect(channel.endTyping).toHaveBeenCalledTimes(1);
    });

    it('leaves no unhandled rejection from any call site when no logger is given', async () => {
      const calls = { startTyping: 0, endTyping: 0 };
      const channel = {
        url: 'channel-a',
        startTyping: () => {
          calls.startTyping += 1;
          return Promise.reject(connectionRequired());
        },
        endTyping: () => {
          calls.endTyping += 1;
          return Promise.reject(connectionRequired());
        },
      };
      const { result, unmount } = renderHook(() => useTypingLifecycle(channel));

      const rejections = await rejectionsDuring(() => {
        result.current.startTyping();
        result.current.stopTyping();
        result.current.startTyping();
        unmount();
      });

      expect(rejections).toEqual([]);
      expect(calls).toEqual({ startTyping: 2, endTyping: 2 });
    });
  });
});
