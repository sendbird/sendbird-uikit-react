import { useState } from 'react';
import {
  Card,
  CardHeader,
  Avatar,
  CardContent,
  CardActions,
  Typography,
  Button,
  TextField,
} from '@mui/material';

export default function UserMessage(props) {
  // props
  const { message, userId, onDeleteMessage, onUpdateMessage } = props;

  // useState
  const [pressedUpdate, setPressedUpdate] = useState(false);
  const [messageText, changeMessageText] = useState(message.message);

  return (
    <div className="user-message">
      <Card>
        <CardHeader
          avatar={
            message.sender ? (
              <Avatar alt="Us" src={message.sender.profileUrl} />
            ) : (
              <Avatar className="user-message__avatar">Us</Avatar>
            )
          }
          title={
            message.sender
              ? message.sender.nickname || message.sender.userId
              : '(No name)'
          }
          subheader="User Message"
        />
        <CardContent>
          {!pressedUpdate && (
            <Typography variant="body2" component="p">
              {message.message}
            </Typography>
          )}
          {pressedUpdate && (
            <div className="user-message__text-area">
              <TextField
                label="Edited text"
                multiline
                variant="filled"
                maxRows={4}
                value={messageText}
                onChange={(event) => {
                  changeMessageText(event.target.value);
                }}
              />
            </div>
          )}
        </CardContent>
        {message.sender && message.sender.userId === userId && (
          <CardActions>
            {!pressedUpdate && (
              <Button
                size="small"
                variant="contained"
                onClick={() => onDeleteMessage(message)}
              >
                Delete
              </Button>
            )}
            {pressedUpdate && (
              <Button
                size="small"
                variant="contained"
                onClick={() => setPressedUpdate(false)}
              >
                Cancel
              </Button>
            )}
            {!pressedUpdate && (
              <Button
                size="small"
                variant="contained"
                onClick={() => {
                  changeMessageText(message.message);
                  setPressedUpdate(true);
                }}
              >
                Update
              </Button>
            )}
            {pressedUpdate && (
              <Button
                size="small"
                variant="contained"
                color="primary"
                onClick={() => {
                  onUpdateMessage(message.messageId, { message: messageText })
                    .then(() => setPressedUpdate(false))
                    .catch((error) => console.error(error));
                }}
              >
                Update
              </Button>
            )}
          </CardActions>
        )}
      </Card>
    </div>
  );
}
