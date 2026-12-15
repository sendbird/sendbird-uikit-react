import { useState } from 'react';
import ChannelList from '@sendbird/uikit-react/GroupChannelList';
import Channel from '@sendbird/uikit-react/GroupChannel';
import ChannelSettings from '@sendbird/uikit-react/ChannelSettings';
import sendbirdSelectors from '@sendbird/uikit-react/sendbirdSelectors';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';

import CustomizedMessageItem from './CustomizedMessageItems';
import { HIGHLIGHT } from './const';

export default function CustomizedApp({ useCustomType }) {
  const [currentChannelUrl, setCurrentChannelUrl] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const store = useSendbirdStateContext();
  const sdk = sendbirdSelectors.getSdk(store);

  const handleSendUserMessage = ({ message }) => {
    if (!sdk) return null;
    // Should return UserMessageCreateParams
    // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.UserMessageCreateParams.html
    // https://github.com/sendbird/sendbird-chat-sdk-javascript/blob/main/lib/__definition.d.ts#L1612
    return {
      message,
      customType: useCustomType ? HIGHLIGHT : '',
    };
  };

  const handleUpdateUserMessage = ({ message }) => {
    if (!sdk) return null;
    // Should return UserMessageUpdateParams
    // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.UserMessageUpdateParams.html
    // https://github.com/sendbird/sendbird-chat-sdk-javascript/blob/main/lib/__definition.d.ts#L1618
    return {
      message,
      customType: useCustomType ? HIGHLIGHT : '',
    };
  };

  const handleSendFileMessage = ({ file }) => {
    if (!sdk) return null;
    // Should return FileMessageCreateParams
    // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.FileMessageCreateParams.html
    // https://github.com/sendbird/sendbird-chat-sdk-javascript/blob/main/lib/__definition.d.ts#L361
    return {
      file,
      customType: useCustomType ? HIGHLIGHT : '',
    };
  };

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
            renderMessage={({ message }) => (
              <CustomizedMessageItem message={message} />
            )}
            onBeforeSendUserMessage={handleSendUserMessage}
            onBeforeSendFileMessage={handleSendFileMessage}
            onBeforeUpdateUserMessage={handleUpdateUserMessage}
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
