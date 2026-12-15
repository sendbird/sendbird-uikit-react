import { useState } from 'react';
import { InputAdornment, IconButton, Box, TextField } from '@mui/material';
import {
  AttachFile as AttachFileIcon,
  Send as SendIcon,
} from '@mui/icons-material';
import { makeStyles } from 'tss-react/mui';
import { useGroupChannelContext } from '@sendbird/uikit-react/GroupChannel/context';
import useSendbirdStateContext from '@sendbird/uikit-react/useSendbirdStateContext';
import sendbirdSelectors from '@sendbird/uikit-react/sendbirdSelectors';

const useStyles = makeStyles()({
  input: {
    display: 'none',
  },
});

function CustomizedMessageInput(props) {
  const store = useSendbirdStateContext();
  const sendUserMessage = sendbirdSelectors.getSendUserMessage(store);
  const sendFileMessage = sendbirdSelectors.getSendFileMessage(store);

  const channelStore = useGroupChannelContext();
  const channel = channelStore?.currentChannel;
  const disabled =
    !channel ||
    (channel.isFrozen && channel.myRole !== 'operator') ||
    channel.myMutedState === 'muted';

  const classes = useStyles();

  const [inputText, setInputText] = useState('');
  const isInputEmpty = inputText.length < 1;

  console.log(isInputEmpty);

  const handleChange = (event) => setInputText(event.target.value);

  const handleSendUserMessage = (event) => {
    sendUserMessage(channel, {
      // Parameters should be an instance of UserMessageCreateParams
      // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.UserMessageCreateParams.html
      // https://github.com/sendbird/sendbird-chat-sdk-javascript/blob/main/lib/__definition.d.ts#L1612
      message: inputText,
    })
      .onSucceeded((message) => {
        console.log(message);
        setInputText('');
      })
      .onFailed((error) => {
        console.error(error.message);
      });
  };

  const handleSendFileMessage = (event) => {
    console.log(event);
    if (event.target.files && event.target.files[0]) {
      // Example of custom validation
      if (event.target.files[0].size > 1 * 1000 * 1000) {
        alert('Image size is greater than 1MB');
        return;
      }

      sendFileMessage(channel, {
        // Parameters should be an instance of FileMessageCreateParams
        // https://sendbird.com/docs/chat/v4/javascript/ref/interfaces/_sendbird_chat_message.FileMessageCreateParams.html
        // https://github.com/sendbird/sendbird-chat-sdk-javascript/blob/main/lib/__definition.d.ts#L361
        file: event.target.files[0],
      })
        .onSucceeded((message) => {
          console.log(message);
          event.target.value = '';
        })
        .onFailed((error) => {
          console.error(error.stack);
        });
    }
  };

  return (
    <div className="customized-message-input">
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
