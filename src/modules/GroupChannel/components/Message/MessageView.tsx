import type { EveryMessage, RenderCustomSeparatorProps, RenderMessageParamsType, ReplyType } from '../../../../types';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTypingLifecycle } from '../../../../hooks/useTypingLifecycle';
import { type EmojiCategory, EmojiContainer, User } from '@sendbird/chat';
import { GroupChannel } from '@sendbird/chat/groupChannel';
import type { FileMessage, UserMessage, UserMessageCreateParams, UserMessageUpdateParams } from '@sendbird/chat/message';
import format from 'date-fns/format';

import { useLocalization } from '../../../../lib/LocalizationContext';
import { MAX_USER_MENTION_COUNT, MAX_USER_SUGGESTION_COUNT, ThreadReplySelectType } from '../../context/const';
import { isDisabledBecauseFrozen, isDisabledBecauseMuted } from '../../context/utils';
import { useDirtyGetMentions } from '../../../Message/hooks/useDirtyGetMentions';
import useDidMountEffect from '../../../../utils/useDidMountEffect';
import { CoreMessageType, getSuggestedReplies, SendableMessageType } from '../../../../utils';
import DateSeparator from '../../../../ui/DateSeparator';
import Label, { LabelColors, LabelTypography } from '../../../../ui/Label';
import MessageInput from '../../../../ui/MessageInput';
import { MessageInputKeys } from '../../../../ui/MessageInput/const';
import MessageContent, { MessageContentProps } from '../../../../ui/MessageContent';

import SuggestedReplies, { SuggestedRepliesProps } from '../SuggestedReplies';
import SuggestedMentionListView from '../SuggestedMentionList/SuggestedMentionListView';
import type { OnBeforeDownloadFileMessageType } from '../../context/types';
import { classnames, deleteNullish } from '../../../../utils/utils';
import useSendbird from '../../../../lib/Sendbird/context/hooks/useSendbird';
import NewMessageIndicator from '../../../../ui/NewMessageSeparator';

export interface MessageProps {
  message: EveryMessage;
  hasSeparator?: boolean;
  hasNewMessageSeparator?: boolean;
  chainTop?: boolean;
  chainBottom?: boolean;
  handleScroll?: (isBottomMessageAffected?: boolean) => void;
  /**
   * Customizes all child components of the message.
   * */
  children?: React.ReactNode;
  /**
   * A function that customizes the rendering of the content portion of message component.
   */
  renderMessageContent?: (props: MessageContentProps) => React.ReactElement;
  /**
   * A function that customizes the rendering of suggested replies component of messages.
   */
  renderSuggestedReplies?: (props: SuggestedRepliesProps) => React.ReactElement;
  /**
   * A function that customizes the rendering of a separator between messages.
   */
  renderCustomSeparator?: (props: RenderCustomSeparatorProps) => React.ReactElement;
  /**
   * A function that customizes the rendering of the edit input portion of the message component.
   * */
  renderEditInput?: () => React.ReactElement;
  /**
   * A function that is called when the new message separator visibility changes.
   */
  onNewMessageSeparatorVisibilityChange?: (isVisible: boolean) => void;
  /**
   * A function that forces scroll to message when new message is received.
   */
  scrollMessageOverflowToTop?: (ref: React.MutableRefObject<any>, message: CoreMessageType) => void;
  /**
   * @deprecated Please use `children` instead
   * @description Customizes all child components of the message.
   * */
  renderMessage?: (props: RenderMessageParamsType) => React.ReactElement;
}

export interface MessageViewProps extends MessageProps {
  channel: GroupChannel;
  emojiContainer: EmojiContainer;

  editInputDisabled: boolean;
  shouldRenderSuggestedReplies: boolean;
  isReactionEnabled?: boolean;
  replyType: ReplyType;
  threadReplySelectType: ThreadReplySelectType;
  nicknamesMap: Map<string, string>;

  renderUserMentionItem?: (props: { user: User }) => React.ReactElement;
  filterEmojiCategoryIds?: (message: SendableMessageType) => EmojiCategory['id'][];
  scrollToMessage: (createdAt: number, messageId: number) => void;
  toggleReaction: (message: SendableMessageType, emojiKey: string, isReacted: boolean) => void;
  setQuoteMessage: React.Dispatch<React.SetStateAction<SendableMessageType | null>>;
  onQuoteMessageClick?: (params: { message: SendableMessageType }) => void;
  onReplyInThreadClick?: (params: { message: SendableMessageType }) => void;

  sendUserMessage: (params: UserMessageCreateParams) => void;
  updateUserMessage: (messageId: number, params: UserMessageUpdateParams) => void;
  resendMessage: (failedMessage: SendableMessageType) => void;
  deleteMessage: (message: CoreMessageType) => Promise<void>;
  markAsUnread?: (message: SendableMessageType) => void;

  renderFileViewer: (props: { message: FileMessage; onCancel: () => void }) => React.ReactElement;
  renderRemoveMessageModal?: (props: { message: EveryMessage; onCancel: () => void }) => React.ReactElement;
  /**
   * You can't use this prop in the Channel component (legacy).
   * Accepting this prop only for the GroupChannel.
   */
  onBeforeDownloadFileMessage?: OnBeforeDownloadFileMessageType;

  animatedMessageId: number | null;
  setAnimatedMessageId: React.Dispatch<React.SetStateAction<number | null>>;

  newMessageIds?: number[] | null;
  setNewMessageIds?: (ids: number[]) => void;

  onMessageAnimated?: () => void;
  /** @deprecated * */
  highLightedMessageId?: number | null;
  /** @deprecated * */
  setHighLightedMessageId?: React.Dispatch<React.SetStateAction<number | null>>;
  /** @deprecated * */
  onMessageHighlighted?: () => void;
  usedInLegacy?: boolean;
}

// TODO: Refactor this component, is too complex now
const MessageView = (props: MessageViewProps) => {
  const {
    // MessageProps
    message,
    children,
    hasSeparator,
    hasNewMessageSeparator,
    chainTop,
    chainBottom,
    handleScroll,
    onNewMessageSeparatorVisibilityChange,
    scrollMessageOverflowToTop,

    // MessageViewProps
    channel,
    emojiContainer,
    editInputDisabled,
    shouldRenderSuggestedReplies,
    isReactionEnabled,
    replyType,
    threadReplySelectType,
    nicknamesMap,

    scrollToMessage,
    toggleReaction,
    setQuoteMessage,
    onQuoteMessageClick,
    onReplyInThreadClick,
    onBeforeDownloadFileMessage,

    sendUserMessage,
    updateUserMessage,
    resendMessage,
    deleteMessage,
    markAsUnread,

    setAnimatedMessageId,
    animatedMessageId,
    onMessageAnimated,
    usedInLegacy = true,

    newMessageIds,
    setNewMessageIds,
  } = props;

  const {
    renderUserMentionItem,
    renderMessage,
    renderMessageContent = (props: MessageContentProps) => <MessageContent {...props} />,
    renderSuggestedReplies = (props: SuggestedRepliesProps) => <SuggestedReplies {...props} />,
    renderCustomSeparator,
    renderEditInput,
    renderFileViewer,
    renderRemoveMessageModal,
    filterEmojiCategoryIds,
  } = deleteNullish(props);

  const { dateLocale, stringSet } = useLocalization();
  const { state } = useSendbird();

  const {
    userId,
    isOnline,
    userMention,
    logger,
    groupChannel,
  } = state.config;
  const maxUserMentionCount = userMention?.maxMentionCount || MAX_USER_MENTION_COUNT;
  const maxUserSuggestionCount = userMention?.maxSuggestionCount || MAX_USER_SUGGESTION_COUNT;

  const [showEdit, setShowEdit] = useState(false);
  const [showRemove, setShowRemove] = useState(false);
  const [showFileViewer, setShowFileViewer] = useState(false);
  // isAnimated state removed — animation now driven by animatedMessageId + onAnimationEnd
  const [mentionNickname, setMentionNickname] = useState('');
  const [mentionedUsers, setMentionedUsers] = useState<User[]>([]);
  const [mentionedUserIds, setMentionedUserIds] = useState<string[]>([]);
  const [messageInputEvent, setMessageInputEvent] = useState<React.KeyboardEvent<HTMLDivElement> | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [mentionSuggestedUsers, setMentionSuggestedUsers] = useState<User[]>([]);
  const editMessageInputRef = useRef(null);
  const messageScrollRef = useRef(null);
  const displaySuggestedMentionList = isOnline
    && groupChannel.enableMention && mentionNickname.length > 0
    && !isDisabledBecauseFrozen(channel)
    && !isDisabledBecauseMuted(channel);

  const mentionNodes = useDirtyGetMentions({ ref: editMessageInputRef }, { logger });
  const ableMention = mentionNodes?.length < maxUserMentionCount;

  useEffect(() => {
    setMentionedUsers(
      mentionedUsers.filter(({ userId }) => {
        const i = mentionedUserIds.indexOf(userId);
        if (i < 0) {
          return false;
        } else {
          mentionedUserIds.splice(i, 1);
          return true;
        }
      }),
    );
  }, [mentionedUserIds]);

  const { startTyping, stopTyping } = useTypingLifecycle(channel, showEdit, logger);

  // Side effect: scroll position update when showEdit is toggled or reactions updated
  useDidMountEffect(() => {
    handleScroll?.();
  }, [showEdit, message?.reactions?.length]);

  // Side effect: scroll position update when message updated or the unread separator appears
  useDidMountEffect(() => {
    handleScroll?.(true);
  }, [message?.updatedAt, (message as UserMessage)?.message, hasNewMessageSeparator]);

  // Side effect: scroll position update when suggested replies are rendered or hidden
  const prevShouldRenderSuggestedReplies = useRef(shouldRenderSuggestedReplies);
  useEffect(() => {
    if (prevShouldRenderSuggestedReplies.current !== shouldRenderSuggestedReplies) {
      handleScroll?.();
    } else {
      prevShouldRenderSuggestedReplies.current = shouldRenderSuggestedReplies;
    }
  }, [shouldRenderSuggestedReplies]);

  useLayoutEffect(() => {
    // Keep the scrollBottom value after fetching new message list (but GroupChannel module is not needed.)
    if (usedInLegacy) handleScroll?.(true);
  }, []);

  // Animation: once triggered, protect with local state until CSS animation completes
  const [showBounce, setShowBounce] = useState(false);
  const isAnimationTarget = animatedMessageId === message.messageId;
  // Fallback timer ref so handleAnimationEnd can cancel it once the real
  // animation completes (avoids double cleanup).
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Hold cleanup logic in a ref so we don't have to put unstable props
  // (animatedMessageId, onMessageAnimated) in effect deps — otherwise a
  // non-memoized onMessageAnimated would cancel the fallback timer on every
  // render before it can fire.
  const finalizeAnimationRef = useRef<() => void>(() => {});
  finalizeAnimationRef.current = () => {
    setShowBounce(false);
    // Only clear if this message is still the animation target
    if (animatedMessageId === message.messageId) {
      setAnimatedMessageId(null);
      onMessageAnimated?.();
    }
  };

  useEffect(() => {
    if (isAnimationTarget) {
      setShowBounce(true);
      // The bounce keyframe is applied to a descendant `.sendbird-message-content`,
      // which is not rendered when consumers supply a custom `renderMessage`.
      // In that case `onAnimationEnd` never fires and the animation state would
      // be stuck, so schedule a fallback to force cleanup after the CSS
      // animation duration (1s) plus a small buffer (matches the prior
      // setTimeout-based timing).
      if (fallbackTimerRef.current !== null) clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = setTimeout(() => {
        fallbackTimerRef.current = null;
        finalizeAnimationRef.current();
      }, 1600);
    }
    return () => {
      if (fallbackTimerRef.current !== null) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [isAnimationTarget]);

  const handleAnimationEnd = useCallback((e: React.AnimationEvent) => {
    if (e.animationName === 'bounce') {
      if (fallbackTimerRef.current !== null) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      finalizeAnimationRef.current();
    }
  }, []);

  useLayoutEffect(() => {
    if (newMessageIds?.length > 0 && newMessageIds.includes(message.messageId)) {
      let rafId: number | null = null;

      rafId = requestAnimationFrame(() => {
        scrollMessageOverflowToTop(messageScrollRef, message);
        setNewMessageIds([]);
      });

      return () => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
      };
    }
  }, [newMessageIds]);

  const renderedCustomSeparator = useMemo(() => renderCustomSeparator?.({ message }) ?? null, [message, renderCustomSeparator]);

  const renderChildren = () => {
    if (children) {
      return children;
    }

    if (renderMessage) {
      const messageProps = { ...props, renderMessage: undefined };
      return renderMessage(messageProps);
    }

    return (
      <>
        {/* Message */}
        {renderMessageContent({
          className: 'sendbird-message-hoc__message-content',
          userId,
          scrollToMessage,
          channel,
          message,
          disabled: !isOnline,
          chainTop,
          chainBottom,
          isReactionEnabled,
          replyType,
          threadReplySelectType,
          nicknamesMap,
          emojiContainer,
          showEdit: setShowEdit,
          showRemove: setShowRemove,
          showFileViewer: setShowFileViewer,
          resendMessage,
          deleteMessage,
          toggleReaction,
          setQuoteMessage,
          onReplyInThread: onReplyInThreadClick,
          onQuoteMessageClick: onQuoteMessageClick,
          onMessageHeightChange: handleScroll,
          onBeforeDownloadFileMessage,
          filterEmojiCategoryIds,
          markAsUnread,
        })}
        { /* Suggested Replies */ }
        {
          shouldRenderSuggestedReplies && renderSuggestedReplies({
            replyOptions: getSuggestedReplies(message),
            onSendMessage: sendUserMessage,
            type: groupChannel?.suggestedRepliesDirection,
          })
        }
        {/* Modal */}
        {showRemove && renderRemoveMessageModal?.({ message, onCancel: () => setShowRemove(false) })}
        {showFileViewer && renderFileViewer({ message: message as FileMessage, onCancel: () => setShowFileViewer(false) })}
      </>
    );
  };

  if (showEdit && message?.isUserMessage?.()) {
    return (
      renderEditInput?.() || (
        <>
          {displaySuggestedMentionList && (
            <SuggestedMentionListView
              currentChannel={channel}
              targetNickname={mentionNickname}
              inputEvent={messageInputEvent ?? undefined}
              renderUserMentionItem={renderUserMentionItem}
              onUserItemClick={(user) => {
                if (user) {
                  setMentionedUsers([...mentionedUsers, user]);
                }
                setMentionNickname('');
                setSelectedUser(user);
                setMessageInputEvent(null);
              }}
              onFocusItemChange={() => {
                setMessageInputEvent(null);
              }}
              onFetchUsers={(users) => {
                setMentionSuggestedUsers(users);
              }}
              ableAddMention={ableMention}
              maxMentionCount={maxUserMentionCount}
              maxSuggestionCount={maxUserSuggestionCount}
            />
          )}
          <MessageInput
            isEdit
            channel={channel}
            disabled={editInputDisabled}
            ref={editMessageInputRef}
            mentionSelectedUser={selectedUser}
            isMentionEnabled={groupChannel.enableMention}
            message={message}
            onStartTyping={startTyping}
            onStopTyping={stopTyping}
            onUpdateMessage={({ messageId, message: editedMessage, mentionTemplate, mentionedUserIds: currentMentionedUserIds }) => {
              updateUserMessage(messageId, {
                message: editedMessage,
                mentionedUserIds: currentMentionedUserIds ?? [],
                mentionedMessageTemplate: mentionTemplate,
              });
              setShowEdit(false);
              stopTyping();
            }}
            onCancelEdit={() => {
              setMentionNickname('');
              setMentionedUsers([]);
              setMentionedUserIds([]);
              setMentionSuggestedUsers([]);
              setShowEdit(false);
              stopTyping();
            }}
            onUserMentioned={(user) => {
              if (selectedUser?.userId === user?.userId) {
                setSelectedUser(null);
                setMentionNickname('');
              }
            }}
            onMentionStringChange={(mentionText) => {
              setMentionNickname(mentionText);
            }}
            onMentionedUserIdsUpdated={(userIds) => {
              setMentionedUserIds(userIds);
            }}
            onKeyDown={(e) => {
              if (
                displaySuggestedMentionList
                && mentionSuggestedUsers?.length > 0
                && ((e.key === MessageInputKeys.Enter && ableMention)
                  || e.key === MessageInputKeys.ArrowUp
                  || e.key === MessageInputKeys.ArrowDown)
              ) {
                setMessageInputEvent(e);
                return true;
              }
              return false;
            }}
          />
        </>
      )
    );
  }

  return (
    <div
      className={classnames(
        'sendbird-msg-hoc sendbird-msg--scroll-ref',
        showBounce && 'sendbird-msg-hoc__animated',
      )}
      onAnimationEnd={showBounce ? handleAnimationEnd : undefined}
      data-testid="sendbird-message-view"
      style={children || renderMessage ? undefined : { marginBottom: '2px' }}
      data-sb-message-id={message.messageId}
      data-sb-created-at={message.createdAt}
      ref={messageScrollRef}
    >
      {/* date-separator */}
      {hasSeparator
        && (renderedCustomSeparator || (
          <DateSeparator>
            <Label type={LabelTypography.CAPTION_2} color={LabelColors.ONBACKGROUND_2}>
              {format(message.createdAt, stringSet.DATE_FORMAT__MESSAGE_LIST__DATE_SEPARATOR, {
                locale: dateLocale,
              })}
            </Label>
          </DateSeparator>
        ))}
      {/* new message indicator */}
      {hasNewMessageSeparator
        && (
          <NewMessageIndicator onVisibilityChange={onNewMessageSeparatorVisibilityChange}>
            <Label type={LabelTypography.CAPTION_2} color={LabelColors.PRIMARY}>
              New Messages
            </Label>
          </NewMessageIndicator>
        )}
      {renderChildren()}
    </div>
  );
};

export default MessageView;
