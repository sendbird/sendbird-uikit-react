import { useState } from 'react';
import { InputAdornment, IconButton, Box, TextField } from '@mui/material';
import {
  AttachFile as AttachFileIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import { useGroupChannelContext } from '@sendbird/uikit-react/GroupChannel/context';
import QuoteMessageInput from '@sendbird/uikit-react/ui/QuoteMessageInput';

function CustomizedMessageInput(props) {
  const {
    currentChannel: channel,
    sendUserMessage,
    sendFileMessage,
    quoteMessage,
    setQuoteMessage,
  } = useGroupChannelContext();
  const disabled =
    !channel ||
    (channel.isFrozen && channel.myRole !== 'operator') ||
    channel.myMutedState === 'muted';

  const [inputText, setInputText] = useState('');
  const isInputEmpty = inputText.length < 1;

  const handleChange = (event) => setInputText(event.target.value);

  const handleSendUserMessage = (event) => {
    sendUserMessage({
      // Parameters should be an instance of UserMessageCreateParams
      // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.UserMessageCreateParams.html
      message: inputText,
    }).catch((error) => {
      console.error(error.message);
    });
    setInputText('');
    setQuoteMessage(null);
  };

  const handleSendFileMessage = (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (file) {
      // Example of custom validation
      if (file.size > 1 * 1000 * 1000) {
        alert('Image size is greater than 1MB');
        return;
      }

      sendFileMessage({
        // Parameters should be an instance of FileMessageCreateParams
        // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.FileMessageCreateParams.html
        file,
      }).catch((error) => {
        console.error(error.stack);
      });
      setQuoteMessage(null);
    }
  };

  if (channel?.isBroadcast && channel.myRole !== 'operator') {
    return null;
  }

  return (
    <div className="customized-message-input">
      {quoteMessage && (
        <QuoteMessageInput
          replyingMessage={quoteMessage}
          onClose={() => setQuoteMessage(null)}
        />
      )}
      <Box component="form" sx={{ mx: 3 }} noValidate autoComplete="off">
        <TextField
          disabled={disabled}
          multiline
          onChange={handleChange}
          value={inputText}
          label="User Message"
          variant="outlined"
          color="primary"
          fullWidth
          InputProps={{
            endAdornment: isInputEmpty ? (
              <InputAdornment position="end">
                <IconButton
                  color="primary"
                  aria-label="upload picture"
                  component="label"
                  disabled={disabled}
                >
                  <AttachFileIcon color={disabled ? 'disabled' : 'primary'} />
                  <input hidden type="file" onChange={handleSendFileMessage} />
                </IconButton>
              </InputAdornment>
            ) : (
              <InputAdornment position="end">
                <IconButton disabled={disabled} onClick={handleSendUserMessage}>
                  <SendIcon color={disabled ? 'disabled' : 'primary'} />
                </IconButton>
              </InputAdornment>
            ),
          }}
        />
      </Box>
    </div>
  );
}

export default CustomizedMessageInput;
