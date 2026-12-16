import './styles.css';
import '@sendbird/uikit-react/dist/index.css';
import { useState } from 'react';
import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider';
import { Button, ButtonGroup } from '@mui/material';
import { APP_ID, USER_ID, NICKNAME, ACCESS_TOKEN } from './const';
import CustomizedApp from './CustomizedApp';
import useStyles from './styles';

export default function App() {
  const { classes } = useStyles();
  const { selected, unselected, rightButton } = classes;
  const [isOnlyMe, setIsOnlyMe] = useState(false);

  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    );
  }

  return (
    <div className="app-wrapper">
      <div className="channel-selector">
        <div className="channel-selector__icons">
          <ButtonGroup>
            <Button
              className={isOnlyMe ? unselected : selected}
              onClick={() => setIsOnlyMe(false)}
              variant={isOnlyMe ? 'outlined' : 'contained'}
              size="large"
            >
              All messages
            </Button>
            <Button
              className={`${isOnlyMe ? selected : unselected} ${rightButton}`}
              onClick={() => setIsOnlyMe(true)}
              variant={isOnlyMe ? 'contained' : 'outlined'}
              size="large"
            >
              My messages
            </Button>
          </ButtonGroup>
        </div>
      </div>
      <SendbirdProvider
        appId={APP_ID}
        userId={USER_ID}
        nickname={NICKNAME}
        accessToken={ACCESS_TOKEN}
      >
        <CustomizedApp isOnlyMe={isOnlyMe} />
      </SendbirdProvider>
    </div>
  );
}
