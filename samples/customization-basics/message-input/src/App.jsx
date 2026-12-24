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
  const [isCustomizedInput, setIsCustomizedInput] = useState(false);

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
              className={isCustomizedInput ? unselected : selected}
              onClick={() => setIsCustomizedInput(false)}
              variant={isCustomizedInput ? 'outlined' : 'contained'}
              size="large"
            >
              Normal Input
            </Button>
            <Button
              className={`${
                isCustomizedInput ? selected : unselected
              } ${rightButton}`}
              onClick={() => setIsCustomizedInput(true)}
              variant={isCustomizedInput ? 'contained' : 'outlined'}
              size="large"
            >
              Custom Input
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
        <CustomizedApp isCustomizedInput={isCustomizedInput} />
      </SendbirdProvider>
    </div>
  );
}
