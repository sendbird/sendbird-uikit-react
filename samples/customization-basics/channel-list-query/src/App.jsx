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
  const [isCustomQuery, setIsCustomQuery] = useState(false);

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
              className={isCustomQuery ? unselected : selected}
              onClick={() => setIsCustomQuery(false)}
              variant={isCustomQuery ? 'outlined' : 'contained'}
              size="large"
            >
              Normal query
            </Button>
            <Button
              className={`${
                isCustomQuery ? selected : unselected
              } ${rightButton}`}
              onClick={() => setIsCustomQuery(true)}
              variant={isCustomQuery ? 'contained' : 'outlined'}
              size="large"
            >
              Custom query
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
        <CustomizedApp isCustomQuery={isCustomQuery} />
      </SendbirdProvider>
    </div>
  );
}
