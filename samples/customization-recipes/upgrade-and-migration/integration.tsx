import { useEffect, useState, type ComponentProps } from 'react';
import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider';
import { GroupChannel } from '@sendbird/uikit-react/GroupChannel';
import { GroupChannelList } from '@sendbird/uikit-react/GroupChannelList';
import { GroupChannelListItem } from '@sendbird/uikit-react/GroupChannelList/components/GroupChannelListItem';
import MessageContent, { type MessageContentProps } from '@sendbird/uikit-react/ui/MessageContent';
import EmojiReactions, { type EmojiReactionsProps } from '@sendbird/uikit-react/ui/EmojiReactions';
import { useLocalization } from '@sendbird/uikit-react/hooks/useLocalization';
import './like.css';

// Customizes a message whose only reaction is `like`; every other case keeps the stock row.
function LikeButton(props: EmojiReactionsProps) {
  const { stringSet } = useLocalization();
  const { message, toggleReaction } = props;
  const [like] = message.reactions;
  if (!toggleReaction || like?.key !== 'like' || message.reactions.length !== 1) return <EmojiReactions {...props} />;

  const pressed = like.hasCurrentUserReacted;
  return (
    <button
      className="recipe-like"
      type="button"
      aria-label={`${stringSet.FEEDBACK_LIKE} ${like.count}`}
      aria-pressed={pressed}
      onMouseDown={event => event.stopPropagation()}
      onTouchStart={event => event.stopPropagation()}
      onClick={() => toggleReaction(message, like.key, pressed)}
    >
      <span aria-hidden="true">♥ </span> {like.count}
    </button>
  );
}

export function ChatMessage(props: MessageContentProps) {
  return <MessageContent {...props} renderEmojiReactions={reactionProps => <LikeButton {...reactionProps} />} />;
}

type ChatSession = {
  appId: string;
  userId: string;
  accessToken: string;
};

function useMobileMode(breakpoint: string | boolean = false) {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof breakpoint !== 'string' || !breakpoint) return;
    // Match SendbirdProvider's breakpoint so Back can unmount the mobile conversation.
    const media = window.matchMedia(`(max-width: ${breakpoint})`);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [breakpoint]);

  return typeof breakpoint === 'boolean' ? breakpoint : Boolean(breakpoint) && matches;
}

export function ExistingAppChat({ appId, userId, accessToken, configureSession, theme, breakpoint }: ChatSession &
  Pick<ComponentProps<typeof SendbirdProvider>, 'configureSession' | 'theme' | 'breakpoint'>) {
  const [channelUrl, setChannelUrl] = useState('');
  const [showMobileList, setShowMobileList] = useState(false);
  const isMobile = useMobileMode(breakpoint);
  const mobileListVisible = isMobile && showMobileList;

  const selectChannel = (url: string) => {
    setChannelUrl(url);
    if (url) setShowMobileList(false);
  };

  return (
    <SendbirdProvider appId={appId} userId={userId} accessToken={accessToken} configureSession={configureSession}
      theme={theme} breakpoint={breakpoint}>
      <div className="migration-example">
        <GroupChannelList
          onChannelSelect={channel => selectChannel(channel?.url ?? '')}
          onChannelCreated={channel => selectChannel(channel.url)}
          // Keep the URL so UIKit can clear it when the channel is deleted.
          selectedChannelUrl={channelUrl}
          disableAutoSelect={mobileListVisible}
          renderChannelPreview={mobileListVisible ? props => (
            // The stock row handles taps and long presses. Stop the list wrapper from selecting it again.
            <div onClick={event => event.stopPropagation()}>
              <GroupChannelListItem {...props} isSelected={false} />
            </div>
          ) : undefined}
        />
        {channelUrl && !mobileListVisible && <GroupChannel
          channelUrl={channelUrl}
          onBackClick={() => setShowMobileList(true)}
          renderMessageContent={props => <ChatMessage {...props} />}
        />}
      </div>
    </SendbirdProvider>
  );
}
