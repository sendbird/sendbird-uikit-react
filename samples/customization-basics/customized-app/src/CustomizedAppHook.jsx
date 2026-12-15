import { useState } from 'react';
import SBChannelList from '@sendbird/uikit-react/GroupChannelList';
import SBConversation from '@sendbird/uikit-react/GroupChannel';
import SBChannelSettings from '@sendbird/uikit-react/ChannelSettings';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';

export default function CustomizedAppHook() {
  const [currentChannelUrl, setCurrentChannelUrl] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const context = useSendbirdStateContext();

  const {
    stores: { sdkStore, userStore },
    config: {
      isOnline,
      userId,
      appId,
      accessToken,
      theme,
      userListQuery,
      logger,
      pubsub,
    },
  } = context;

  return (
    <div className="sendbird-app__wrap">
      <div className="sendbird-app__channellist-wrap">
        <SBChannelList
          onChannelCreated={(channel) => {
            setCurrentChannelUrl(channel.url);
          }}
          onChannelSelect={(channel) => {
            setCurrentChannelUrl(channel?.url ?? null);
          }}
          selectedChannelUrl={currentChannelUrl}
        />
      </div>
      <div className="sendbird-app__conversation-wrap">
        <SBConversation
          channelUrl={currentChannelUrl}
          onChatHeaderActionClick={() => {
            setShowSettings(true);
          }}
        />
      </div>
      {showSettings && (
        <div className="sendbird-app__settingspanel-wrap">
          <SBChannelSettings
            channelUrl={currentChannelUrl}
            onCloseClick={() => {
              setShowSettings(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
