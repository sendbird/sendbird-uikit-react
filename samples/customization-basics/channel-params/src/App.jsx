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
  const [isCustomParams, setIsCustomParams] = useState(false);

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
              className={isCustomParams ? unselected : selected}
              onClick={() => setIsCustomParams(false)}
              variant={isCustomParams ? 'outlined' : 'contained'}
              size="large"
            >
              Normal Params
            </Button>
            <Button
              className={`${
                isCustomParams ? selected : unselected
              } ${rightButton}`}
              onClick={() => setIsCustomParams(true)}
              variant={isCustomParams ? 'contained' : 'outlined'}
              size="large"
            >
              Custom Params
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
        <CustomizedApp isCustomParams={isCustomParams} />
      </SendbirdProvider>
    </div>
  );
}
