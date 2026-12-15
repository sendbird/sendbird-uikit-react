import { useState, useMemo } from 'react';
import ChannelList from '@sendbird/uikit-react/GroupChannelList';
import Channel from '@sendbird/uikit-react/GroupChannel';
import ChannelSettings from '@sendbird/uikit-react/ChannelSettings';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';

export default function CustomizedApp({ isOnlyMe }) {
  const [currentChannelUrl, setCurrentChannelUrl] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const { config } = useSendbirdStateContext();

  const queries = useMemo(
    () => ({
      senderUserIdsFilter: [config.userId],
      prevResultSize: 30,
      includeReplies: false,
      includeReactions: false,
    }),
    []
  );

  return (
    <div className="customized-app">
      <div className="sendbird-app__wrap">
        <div className="sendbird-app__channellist-wrap">
          <ChannelList
            onChannelCreated={(channel) => {
              setCurrentChannelUrl(channel.url);
            }}
            onChannelSelect={(channel) => {
              setCurrentChannelUrl(channel?.url ?? null);
            }}
          />
        </div>
        <div className="sendbird-app__conversation-wrap">
          <Channel
            channelUrl={currentChannelUrl}
            onChatHeaderActionClick={() => {
              setShowSettings(true);
            }}
            messageListQueryParams={isOnlyMe ? queries : null}
          />
        </div>
        {showSettings && (
          <div className="sendbird-app__settingspanel-wrap">
            <ChannelSettings
              channelUrl={currentChannelUrl}
              onCloseClick={() => {
                setShowSettings(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
