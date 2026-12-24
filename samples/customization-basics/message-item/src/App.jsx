import './styles.css';
import '@sendbird/uikit-react/dist/index.css';
import { useState } from 'react';
import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider';
import { Button, ButtonGroup } from '@mui/material';
import { APP_ID } from './const';
import useSampleLogin, { userListQuery } from './useSampleLogin';
import CustomizedApp from './CustomizedApp';
import useStyles from './styles';

export default function App() {
  const { user, eventHandlers, loginForm } = useSampleLogin();
  const { classes } = useStyles();
  const { selected, unselected, rightButton } = classes;
  const [customizedMessage, setCustomizedMessage] = useState(false);

  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    );
  }
  if (!user) return loginForm;

  return (
    <div className="app-wrapper">
      <div className="channel-selector">
        <div className="channel-selector__icons">
          <ButtonGroup>
            <Button
              className={customizedMessage ? unselected : selected}
              onClick={() => setCustomizedMessage(false)}
              variant={customizedMessage ? 'outlined' : 'contained'}
              size="large"
            >
              Normal Messages
            </Button>
            <Button
              className={`${
                customizedMessage ? selected : unselected
              } ${rightButton}`}
              onClick={() => setCustomizedMessage(true)}
              variant={customizedMessage ? 'contained' : 'outlined'}
              size="large"
            >
              Customized Messages
            </Button>
          </ButtonGroup>
        </div>
      </div>
      <SendbirdProvider
        appId={APP_ID}
        userId={user.userId}
        nickname={user.nickname}
        accessToken={user.accessToken}
        userListQuery={userListQuery}
        eventHandlers={eventHandlers}
      >
        <CustomizedApp customizedMessage={customizedMessage} />
      </SendbirdProvider>
    </div>
  );
}
