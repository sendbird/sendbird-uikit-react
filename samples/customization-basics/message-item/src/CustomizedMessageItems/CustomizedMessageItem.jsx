import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import sendbirdSelectors from '@sendbird/uikit-react/sendbirdSelectors';

import AdminMessage from './AdminMessage';
import FileMessage from './FileMessage';
import UserMessage from './UserMessage';
import { useGroupChannelContext } from '@sendbird/uikit-react/GroupChannel/context';

export default function CustomizedMessageItem(props) {
  const { message } = props;

  const store = useSendbirdStateContext();
  const { currentChannel } = useGroupChannelContext();
  const onDeleteMessage_ = sendbirdSelectors.getDeleteMessage(store);
  const onUpdateMessage_ = sendbirdSelectors.getUpdateUserMessage(store);

  const onDeleteMessage = (message) => {
    onDeleteMessage_(currentChannel, message);
  };

  const onUpdateMessage = (messageId, params) => {
    return onUpdateMessage_(currentChannel, messageId, params);
  };

  let messageItem = <div />;
  if (message.isAdminMessage && message.isAdminMessage()) {
    messageItem = <AdminMessage message={message} />;
  } else if (message.isFileMessage && message.isFileMessage()) {
    messageItem = (
      <FileMessage
        message={message}
        userId={store.config.userId}
        onDeleteMessage={onDeleteMessage}
      />
    );
  } else if (message.isUserMessage && message.isUserMessage()) {
    messageItem = (
      <UserMessage
        message={message}
        userId={store.config.userId}
        onDeleteMessage={onDeleteMessage}
        onUpdateMessage={onUpdateMessage}
      />
    );
  }

  return (
    <div id={message.messageId} className="customized-message-item">
      {messageItem}
      <br />
    </div>
  );
}
