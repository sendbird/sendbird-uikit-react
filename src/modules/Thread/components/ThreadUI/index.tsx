import React, { ReactNode, useEffect, useRef, useState } from 'react';

import './index.scss';

import { useLocalization } from '../../../../lib/LocalizationContext';
import { getChannelTitle } from '../../../GroupChannel/components/GroupChannelHeader/utils';
import { ParentMessageStateTypes, ThreadListStateTypes } from '../../types';
import ParentMessageInfo from '../ParentMessageInfo';
import ThreadHeader from '../ThreadHeader';
import ThreadList from '../ThreadList';
import ThreadMessageInput from '../ThreadMessageInput';
import useMemorizedHeader from './useMemorizedHeader';
import useMemorizedParentMessageInfo from './useMemorizedParentMessageInfo';
import useMemorizedThreadList from './useMemorizedThreadList';
import Label, { LabelTypography, LabelColors } from '../../../../ui/Label';
import { isAboutSame } from '../../context/utils';
import { MessageProvider } from '../../../Message/context/MessageProvider';
import { SendableMessageType, getHTMLTextDirection } from '../../../../utils';
import { classnames } from '../../../../utils/utils';
import useThread from '../../context/useThread';
import useSendbird from '../../../../lib/Sendbird/context/hooks/useSendbird';

export interface ThreadUIProps {
  renderHeader?: () => React.ReactElement;
  renderParentMessageInfo?: () => ReactNode;
  renderMessage?: (props: {
    message: SendableMessageType,
    chainTop: boolean,
    chainBottom: boolean,
    hasSeparator: boolean,
  }) => React.ReactElement;
  renderFileUploadIcon?: () => React.ReactElement;
  renderVoiceMessageIcon?: () => React.ReactElement;
  renderSendMessageIcon?: () => React.ReactElement;
  renderMessageInput?: () => React.ReactElement;
  renderCustomSeparator?: () => React.ReactElement;
  renderParentMessageInfoPlaceholder?: (type: ParentMessageStateTypes) => React.ReactElement;
  renderThreadListPlaceHolder?: (type: ThreadListStateTypes) => React.ReactElement;
}

interface FetchStatus {
  messageId?: number;
  prevInFlight: boolean;
  nextInFlight: boolean;
  emptyAt: string | null;
  autoFill: { key: string; clientHeight: number } | null;
}

const createFetchStatus = (messageId?: number): FetchStatus => ({
  messageId,
  prevInFlight: false,
  nextInFlight: false,
  emptyAt: null,
  autoFill: null,
});

const ThreadUI: React.FC<ThreadUIProps> = ({
  renderHeader,
  renderParentMessageInfo = () => <ParentMessageInfo className="sendbird-thread-ui__parent-message-info" />,
  renderMessage,
  renderMessageInput,
  renderCustomSeparator,
  renderParentMessageInfoPlaceholder,
  renderThreadListPlaceHolder,
  renderFileUploadIcon,
  renderVoiceMessageIcon,
  renderSendMessageIcon,
}: ThreadUIProps): React.ReactElement => {
  const { state: { stores, config } } = useSendbird();
  const currentUserId = stores?.sdkStore?.sdk?.currentUser?.userId;
  const {
    stringSet,
  } = useLocalization();
  const {
    state: {
      message,
      currentChannel,
      allThreadMessages,
      parentMessage,
      parentMessageState,
      threadListState,
      hasMorePrev,
      hasMoreNext,
      onHeaderActionClick,
      onMoveToParentMessage,
    },
    actions: {
      fetchPrevThreads,
      fetchNextThreads,
    },
  } = useThread();
  // Gate the count on the same initialized-parent state as the thread list below; otherwise, on a
  // thread switch the previous thread's replies linger in the store (until the new collection mirrors)
  // and would show a stale reply count above the hidden list.
  const replyCount = parentMessageState === ParentMessageStateTypes.INITIALIZED ? allThreadMessages.length : 0;
  const isByMe = currentUserId === parentMessage?.sender?.userId;

  // Memoized custom components
  const MemorizedHeader = useMemorizedHeader({ renderHeader });
  const MemorizedParentMessageInfo = useMemorizedParentMessageInfo({
    parentMessage,
    parentMessageState,
    renderParentMessageInfo,
    renderParentMessageInfoPlaceholder,
  });
  const MemorizedThreadList = useMemorizedThreadList({
    threadListState: parentMessageState === ParentMessageStateTypes.INITIALIZED ? threadListState : ThreadListStateTypes.NIL,
    renderThreadListPlaceHolder,
  });

  // scroll
  const [scrollBottom, setScrollBottom] = useState(0);
  const [scrollBottomMessageId, setScrollBottomMessageId] = useState(message?.messageId);
  if (scrollBottomMessageId !== message?.messageId) {
    setScrollBottomMessageId(message?.messageId);
    setScrollBottom(0);
  }
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);
  const fetchStatus = useRef(createFetchStatus(message?.messageId));
  const getFetchStatus = () => {
    if (fetchStatus.current.messageId !== message?.messageId) {
      fetchStatus.current = createFetchStatus(message?.messageId);
    }
    return fetchStatus.current;
  };
  const [fetchSettledCount, setFetchSettledCount] = useState(0);
  const earliestKey = `${parentMessage?.messageId}:${allThreadMessages[0]?.messageId}`;
  const latestKey = `${parentMessage?.messageId}:${allThreadMessages[allThreadMessages.length - 1]?.messageId}`;

  const loadPrevThreads = (keepFirstReplyInPlace: boolean) => {
    const status = getFetchStatus();
    if (status.prevInFlight || status.emptyAt === earliestKey) return;
    status.prevInFlight = true;
    const requestedAt = earliestKey;
    const firstNode = keepFirstReplyInPlace ? scrollRef.current?.querySelector('.sendbird-thread-list-item') : null;
    fetchPrevThreads((messages) => {
      if (!messages) return;
      if (messages.length === 0) {
        status.emptyAt = requestedAt;
        return;
      }
      try {
        firstNode?.scrollIntoView?.({ block: 'start', inline: 'nearest' });
      } catch (error) {
        //
      }
    })
      .catch(() => {
        // Fetch failures are non-fatal; the list simply does not extend.
      })
      .finally(() => {
        status.prevInFlight = false;
        setFetchSettledCount((count) => count + 1);
      });
  };

  const loadNextThreadsToFill = () => {
    const status = getFetchStatus();
    status.nextInFlight = true;
    fetchNextThreads()
      .catch(() => {
        // Fetch failures are non-fatal; the list simply does not extend.
      })
      .finally(() => {
        status.nextInFlight = false;
        setFetchSettledCount((count) => count + 1);
      });
  };

  useEffect(() => {
    const element = scrollRef.current;
    const status = getFetchStatus();
    const isOpenedFromReply = Boolean(message && parentMessage && message.messageId !== parentMessage.messageId);
    if (
      !element
      || !(isOpenedFromReply ? hasMoreNext : hasMorePrev)
      || status.prevInFlight
      || status.nextInFlight
      || parentMessageState !== ParentMessageStateTypes.INITIALIZED
      || threadListState !== ThreadListStateTypes.INITIALIZED
    ) return;
    const key = isOpenedFromReply ? `next:${latestKey}` : `prev:${earliestKey}`;
    const { clientHeight, scrollHeight } = element;
    if (clientHeight === 0 || scrollHeight > clientHeight || status.autoFill?.key === key) return;
    const lastAutoFill = status.autoFill;
    if (lastAutoFill && clientHeight > lastAutoFill.clientHeight) return;
    status.autoFill = { key, clientHeight };
    if (isOpenedFromReply) {
      loadNextThreadsToFill();
    } else {
      loadPrevThreads(false);
    }
  }, [message?.messageId, earliestKey, latestKey, hasMorePrev, hasMoreNext, parentMessageState, threadListState, fetchSettledCount]);

  const loadPrevThreadsOnScrollUpAtTop = () => {
    const element = scrollRef.current;
    if (element && isAboutSame(element.scrollTop, 0, 10) && hasMorePrev) {
      loadPrevThreads(true);
    }
  };
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      loadPrevThreadsOnScrollUpAtTop();
    }
  };
  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  };
  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const startY = touchStartY.current;
    const currentY = e.touches[0]?.clientY;
    if (startY !== null && currentY !== undefined && currentY > startY) {
      loadPrevThreadsOnScrollUpAtTop();
    }
  };

  const onScroll = (e) => {
    const element = e.target;
    const {
      scrollTop,
      clientHeight,
      scrollHeight,
    } = element;

    if (isAboutSame(scrollTop, 0, 10) && hasMorePrev) {
      loadPrevThreads(true);
    }

    if (isAboutSame(clientHeight + scrollTop, scrollHeight, 10) && hasMoreNext) {
      const scrollTop_ = scrollTop;
      fetchNextThreads((messages) => {
        if (messages) {
          try {
            element.scrollTop = scrollTop_;
            if (scrollRef.current) {
              scrollRef.current.scrollTop = scrollTop_;
            }
          } catch (error) {
            //
          }
        }
      }).catch(() => {
        // Fetch failures are non-fatal for the scroll handler; the list simply does not extend.
      });
    }

    // save the lastest scroll bottom value
    if (scrollRef?.current) {
      const current = scrollRef?.current;
      setScrollBottom(current.scrollHeight - current.scrollTop - current.offsetHeight);
    }
  };

  return (
    <div className='sendbird-thread-ui'>
      {
        MemorizedHeader || (
          <ThreadHeader
            className="sendbird-thread-ui__header"
            channelName={getChannelTitle(currentChannel, currentUserId ?? '', stringSet)}
            onActionIconClick={onHeaderActionClick}
            onChannelNameClick={() => {
              onMoveToParentMessage?.({ message: parentMessage, channel: currentChannel });
            }}
          />
        )
      }
      <div
        className={classnames('sendbird-thread-ui--scroll', 'sendbird-conversation__messages')}
        ref={scrollRef}
        onScroll={onScroll}
        onWheel={onWheel}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        dir={getHTMLTextDirection(config?.htmlTextDirection, config?.forceLeftToRightMessageLayout)}
      >
        <MessageProvider message={parentMessage} isByMe={isByMe}>
          {MemorizedParentMessageInfo}
        </MessageProvider>
        {
          replyCount > 0 && (
            <div className="sendbird-thread-ui__reply-counts">
              <Label
                type={LabelTypography.BODY_1}
                color={LabelColors.ONBACKGROUND_3}
              >
                {`${replyCount} ${replyCount > 1 ? stringSet.THREAD__THREAD_REPLIES : stringSet.THREAD__THREAD_REPLY}`}
              </Label>
            </div>
          )
        }
        {
          MemorizedThreadList || (
            <ThreadList
              className="sendbird-thread-ui__thread-list"
              renderMessage={renderMessage}
              renderCustomSeparator={renderCustomSeparator}
              scrollRef={scrollRef}
              scrollBottom={scrollBottom}
            />
          )
        }
      </div>
      {/* MessageInput */}
      {
        renderMessageInput?.() || (
          <ThreadMessageInput
            className="sendbird-thread-ui__message-input"
            renderFileUploadIcon={renderFileUploadIcon}
            renderVoiceMessageIcon={renderVoiceMessageIcon}
            renderSendMessageIcon={renderSendMessageIcon}
          />
        )
      }
    </div>
  );
};

export default ThreadUI;
