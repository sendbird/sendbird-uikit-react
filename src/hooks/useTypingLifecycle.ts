import { useCallback, useEffect, useRef } from 'react';

import type { Logger } from '../lib/Sendbird/types';

type TypingChannel = {
  url?: string;
  startTyping?: () => Promise<void> | void;
  endTyping?: () => Promise<void> | void;
} | null | undefined;

const handleTypingFailure = (request: Promise<void> | void, title: string, logger?: Logger) => {
  Promise.resolve(request).catch((error: unknown) => {
    logger?.warning(title, { error });
  });
};

/**
 * Tracks typing lifecycle on a Sendbird channel and ensures `endTyping` is
 * sent when the channel changes, the `active` flag toggles to false, or the
 * component unmounts. Returns memoized `startTyping`/`stopTyping` helpers
 * that the caller wires to input events.
 *
 * @param channel - the channel currently being typed in
 * @param active  - when set to false, the cleanup runs and clears typing
 *                  state. Useful for edit-mode wrappers that pass `showEdit`
 *                  so closing the edit panel emits `endTyping`.
 */
export function useTypingLifecycle(
  channel: TypingChannel,
  active?: boolean,
  logger?: Logger,
): { startTyping: () => void; stopTyping: () => void } {
  // Holds the channel that startTyping was last invoked on. Storing the
  // actual reference (rather than a boolean flag) ensures endTyping is sent
  // on the same channel instance that received startTyping, even if the
  // channel object is re-instantiated under the same URL.
  const typingChannelRef = useRef<TypingChannel>(null);
  const loggerRef = useRef(logger);
  loggerRef.current = logger;

  const startTyping = useCallback(() => {
    handleTypingFailure(channel?.startTyping?.(), 'useTypingLifecycle: startTyping failed', logger);
    typingChannelRef.current = channel ?? null;
  }, [channel, logger]);

  const stopTyping = useCallback(() => {
    handleTypingFailure(typingChannelRef.current?.endTyping?.(), 'useTypingLifecycle: endTyping failed', logger);
    typingChannelRef.current = null;
  }, [logger]);

  // Run cleanup on channel URL change, active toggle, or unmount.
  // Reads typingChannelRef so endTyping is sent on the channel where
  // startTyping was actually invoked.
  useEffect(() => {
    return () => {
      if (typingChannelRef.current) {
        handleTypingFailure(typingChannelRef.current.endTyping?.(), 'useTypingLifecycle: endTyping failed', loggerRef.current);
        typingChannelRef.current = null;
      }
    };
  }, [channel?.url, active]);

  return { startTyping, stopTyping };
}
