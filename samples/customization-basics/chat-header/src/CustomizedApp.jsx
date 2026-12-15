import { useState } from 'react';
import ChannelList from '@sendbird/uikit-react/GroupChannelList';
import Channel from '@sendbird/uikit-react/GroupChannel';
import ChannelSettings from '@sendbird/uikit-react/ChannelSettings';

import CustomizedHeader from './CustomizedHeader';

export default function CustomizedApp({ isCustomizedHeader }) {
  const [currentChannelUrl, setCurrentChannelUrl] = useState(null);
  const [showSettings, setShowSettings] = useState(false);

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
            selectedChannelUrl={currentChannelUrl}
          />
        </div>
        <div className="sendbird-app__conversation-wrap">
          <Channel
            channelUrl={currentChannelUrl}
            onChatHeaderActionClick={() => {
              setShowSettings(!showSettings);
            }}
            renderChannelHeader={
              isCustomizedHeader
                ? () => (
                    <CustomizedHeader
                      onChatHeaderActionClick={() =>
                        setShowSettings(!showSettings)
                      }
                    />
                  )
                : null
            }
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
