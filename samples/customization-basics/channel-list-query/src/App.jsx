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
  const [isCustomQuery, setIsCustomQuery] = useState(false);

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
        userId={USER_ID}
        nickname={NICKNAME}
        accessToken={ACCESS_TOKEN}
      >
        <CustomizedApp isCustomQuery={isCustomQuery} />
      </SendbirdProvider>
    </div>
  );
}
