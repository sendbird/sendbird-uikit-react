import { useSyncExternalStore } from 'use-sync-external-store/shim';
import { useContext, useCallback, useMemo } from 'react';
import type { GroupChannel } from '@sendbird/chat/groupChannel';
import type { SendbirdError } from '@sendbird/chat';

import type {
  FileMessage,
  FileMessageCreateParams,
  MultipleFilesMessage,
  MultipleFilesMessageCreateParams,
  UserMessage,
  UserMessageCreateParams,
  UserMessageUpdateParams,
} from '@sendbird/chat/message';

import { SendableMessageType } from '../../../../utils';
import { getMessageTopOffset } from '../utils';
import useSendbird from '../../../../lib/Sendbird/context/hooks/useSendbird';
import { GroupChannelContext } from '../GroupChannelProvider';
import type { GroupChannelState, MessageActions } from '../types';
import { useMessageActions } from './useMessageActions';
import { pendingMessageJumps } from './messageJumps';
import type { JumpMessage, MessageJumpApiResult, PendingMessageJump } from './messageJumps';

export interface GroupChannelActions extends MessageActions {
  // Channel actions
  setCurrentChannel: (channel: GroupChannel) => void;
  handleChannelError: (error: SendbirdError) => void;
  markAsReadAll: (channel: GroupChannel) => void;
  markAsUnread: (message: SendableMessageType, source?: 'manual' | 'internal') => void;
  setReadStateChanged: (state: string) => void;
  setFirstUnreadMessageId: (messageId: number | string | null) => void;

  // Message actions
  sendUserMessage: (params: UserMessageCreateParams) => Promise<UserMessage>;
  sendFileMessage: (params: FileMessageCreateParams) => Promise<FileMessage>;
  sendMultipleFilesMessage: (params: MultipleFilesMessageCreateParams) => Promise<MultipleFilesMessage>;
  updateUserMessage: (messageId: number, params: UserMessageUpdateParams) => Promise<UserMessage>;

  setNewMessageIds: (ids: number[]) => void;

  // UI actions
  setQuoteMessage: (message: SendableMessageType | null) => void;
  setAnimatedMessageId: (messageId: number | null) => void;
  setIsScrollBottomReached: (isReached: boolean) => void;

  // Scroll actions
  scrollToBottom: (animated?: boolean) => Promise<void>;
  scrollToMessage: (
    createdAt: number,
    messageId: number,
    messageFocusAnimated?: boolean,
    scrollAnimated?: boolean
  ) => Promise<void>;

  // Reaction action
  toggleReaction: (message: SendableMessageType, emojiKey: string, isReacted: boolean) => void;
}

const MESSAGE_JUMP_WAIT_LIMIT = 10000;

const latestScrollRequests = new WeakMap<object, object>();

export const isMessageJumpPending = (store: object | null): boolean => !!store && pendingMessageJumps.has(store);

export const useGroupChannel = () => {
  const store = useContext(GroupChannelContext);
  if (!store) throw new Error('useGroupChannel must be used within a GroupChannelProvider');

  const { state: { config } } = useSendbird();
  const { markAsReadScheduler } = config;
  const state: GroupChannelState = useSyncExternalStore(store.subscribe, store.getState);

  const setAnimatedMessageId = useCallback((messageId: number | null) => {
    store.setState(state => ({ ...state, animatedMessageId: messageId }));
  }, []);

  const setIsScrollBottomReached = useCallback((isReached: boolean) => {
    store.setState(state => ({ ...state, isScrollBottomReached: isReached }));
  }, []);

  const scrollToBottom = useCallback(async (animated?: boolean) => {
    pendingMessageJumps.delete(store);
    latestScrollRequests.delete(store);
    if (!state.scrollRef.current) return;
    setAnimatedMessageId(null);
    setIsScrollBottomReached(true);

    if (config.isOnline && state.hasNext()) {
      await state.resetWithStartingPoint(Number.MAX_SAFE_INTEGER);
    }

    // Wait for DOM to be updated after resetWithStartingPoint or state changes
    // Use requestAnimationFrame to ensure DOM is fully rendered (compatible with React 16-19)
    requestAnimationFrame(() => {
      state.scrollPubSub?.publish('scrollToBottom', { animated });
    });

    if (state.currentChannel && !state.hasNext()) {
      state.resetNewMessages();
      if (!state.disableMarkAsRead) {
        if (!config.groupChannel.enableMarkAsUnread && state.currentChannel.myMemberState !== 'none') {
          markAsReadScheduler.push(state.currentChannel);
        }
      }
    }
  }, [state.scrollRef.current, config.isOnline, markAsReadScheduler, config.groupChannel.enableMarkAsUnread]);

  const markAsReadAll = useCallback((channel: GroupChannel) => {
    if (config.isOnline && !state.disableMarkAsRead && channel) {
      markAsReadScheduler?.push(channel);
    }
  }, [config.isOnline, state.disableMarkAsRead]);

  const scrollToMessage = useCallback(async (
    createdAt: number,
    messageId: number,
    messageFocusAnimated?: boolean,
    scrollAnimated?: boolean,
  ) => {
    const jump = {};
    latestScrollRequests.set(store, jump);
    const element = state.scrollRef.current;
    const parentNode = element?.parentNode as HTMLDivElement;
    const clickHandler = {
      activate() {
        if (!element || !parentNode) return;
        element.style.pointerEvents = 'auto';
        parentNode.style.cursor = 'auto';
      },
      deactivate() {
        if (!element || !parentNode) return;
        element.style.pointerEvents = 'none';
        parentNode.style.cursor = 'wait';
      },
    };

    clickHandler.deactivate();

    const message = isMessageJumpPending(store)
      ? undefined
      : state.messages.find((it) => it.messageId === messageId || it.createdAt === createdAt);

    if (message) {
      const topOffset = getMessageTopOffset(message.createdAt);
      if (topOffset !== null) state.scrollPubSub.publish('scroll', { top: topOffset, animated: scrollAnimated });
      if (messageFocusAnimated ?? true) setAnimatedMessageId(messageId);
    } else if (state.initialized) {
      let hasTimedOut = false;
      let isLandingDue = false;
      let apiResult: MessageJumpApiResult | null = null;
      let stopWaiting = () => {};
      const isCurrentJump = () => latestScrollRequests.get(store) === jump;
      const pendingJump: PendingMessageJump = {
        onApiResult(result) {
          if (apiResult) return;
          apiResult = result;
          landAfterApiResult();
        },
      };
      const finishJump = () => {
        clearTimeout(waitLimit);
        if (pendingMessageJumps.get(store) === pendingJump) pendingMessageJumps.delete(store);
      };
      const waitLimit = setTimeout(() => {
        hasTimedOut = true;
        stopWaiting();
        finishJump();
      }, MESSAGE_JUMP_WAIT_LIMIT);
      const findClosestMessage = <T extends JumpMessage>(messages: readonly T[]): T | null => {
        let closest: T | null = null;
        for (const it of messages) {
          if (it.createdAt <= createdAt && (!closest || it.createdAt > closest.createdAt)) closest = it;
        }
        return closest;
      };
      const scrollToClosestMessage = (message: { createdAt: number }) => {
        const topOffset = getMessageTopOffset(message.createdAt);
        if (topOffset !== null) {
          state.scrollPubSub.publish('scroll', {
            top: topOffset,
            lazy: false,
            animated: scrollAnimated,
          });
        }
        if (messageFocusAnimated ?? true) setAnimatedMessageId(messageId);
      };
      const landAfterApiResult = () => {
        if (hasTimedOut || !isLandingDue || !apiResult) return;
        const closestMessage = findClosestMessage(apiResult.error ? store.getState().messages : apiResult.messages);
        if (!closestMessage) {
          finishJump();
          return;
        }
        const scrollOnceRendered = () => {
          if (!store.getState().messages.some((it) => it.messageId === closestMessage.messageId)) return;
          stopWaiting();
          clearTimeout(waitLimit);
          requestAnimationFrame(() => {
            finishJump();
            const renderedMessage = findClosestMessage(store.getState().messages);
            if (renderedMessage && isCurrentJump()) scrollToClosestMessage(renderedMessage);
          });
        };
        stopWaiting = store.subscribe(scrollOnceRendered);
        scrollOnceRendered();
      };
      pendingMessageJumps.set(store, pendingJump);
      try {
        await state.resetWithStartingPoint(createdAt);
      } catch (error) {
        finishJump();
        throw error;
      }
      setTimeout(() => {
        if (hasTimedOut) return;
        isLandingDue = true;
        landAfterApiResult();
      }, 500);
    }
    clickHandler.activate();
  }, [
    setAnimatedMessageId,
    state.initialized,
    state.scrollRef.current,
    state.messages?.map(it => it?.messageId),
  ]);

  const toggleReaction = useCallback((message: SendableMessageType, emojiKey: string, isReacted: boolean) => {
    if (!state.currentChannel) return;
    if (isReacted) {
      state.currentChannel.deleteReaction(message, emojiKey)
        .catch(error => {
          config.logger?.warning('Failed to delete reaction:', error);
        });
    } else {
      state.currentChannel.addReaction(message, emojiKey)
        .catch(error => {
          config.logger?.warning('Failed to add reaction:', error);
        });
    }
  }, [state.currentChannel?.deleteReaction, state.currentChannel?.addReaction]);

  const messageActions = useMessageActions({
    ...state,
    scrollToBottom,
  });

  const setCurrentChannel = useCallback((channel: GroupChannel | null) => {
    store.setState(state => ({
      ...state,
      currentChannel: channel,
      fetchChannelError: null,
      quoteMessage: state.currentChannel?.url === channel?.url ? state.quoteMessage : null,
      animatedMessageId: null,
      nicknamesMap: channel ? new Map(
        channel.members.map(({ userId, nickname }) => [userId, nickname]),
      ) : new Map(),
    }), true);
  }, []);

  const handleChannelError = useCallback((error: SendbirdError) => {
    store.setState(state => ({
      ...state,
      currentChannel: null,
      fetchChannelError: error,
      quoteMessage: null,
      animatedMessageId: null,
    }));
  }, []);

  const setQuoteMessage = useCallback((message: SendableMessageType | null) => {
    store.setState(state => ({ ...state, quoteMessage: message }));
  }, []);

  const setReadStateChanged = useCallback((readState: string) => {
    store.setState(state => ({ ...state, readState }));
  }, []);

  const setFirstUnreadMessageId = useCallback((messageId: number | null) => {
    store.setState(state => ({ ...state, firstUnreadMessageId: messageId }));
  }, []);

  const setNewMessageIds = useCallback((newMessageIds: number[]) => {
    store.setState(state => ({ ...state, newMessageIds }));
  }, []);

  const actions: GroupChannelActions = useMemo(() => {
    return {
      setCurrentChannel,
      handleChannelError,
      markAsReadAll,
      markAsUnread: state.markAsUnread,
      setReadStateChanged,
      setFirstUnreadMessageId,
      setNewMessageIds,
      setQuoteMessage,
      scrollToBottom,
      scrollToMessage,
      toggleReaction,
      setAnimatedMessageId,
      setIsScrollBottomReached,
      ...messageActions,
    };
  }, [
    setCurrentChannel,
    handleChannelError,
    markAsReadAll,
    state.markAsUnread,
    setReadStateChanged,
    setFirstUnreadMessageId,
    setQuoteMessage,
    scrollToBottom,
    scrollToMessage,
    toggleReaction,
    setAnimatedMessageId,
    setIsScrollBottomReached,
    messageActions,
  ]);

  return { state, actions };
};
