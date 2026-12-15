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
  const [isCustomizedHeader, setIsCustomizedHeader] = useState(false);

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
              className={isCustomizedHeader ? unselected : selected}
              onClick={() => setIsCustomizedHeader(false)}
              variant={isCustomizedHeader ? 'outlined' : 'contained'}
              size="large"
            >
              Normal Header
            </Button>
            <Button
              className={`${
                isCustomizedHeader ? selected : unselected
              } ${rightButton}`}
              onClick={() => setIsCustomizedHeader(true)}
              variant={isCustomizedHeader ? 'contained' : 'outlined'}
              size="large"
            >
              Custom Header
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
        <CustomizedApp isCustomizedHeader={isCustomizedHeader} />
      </SendbirdProvider>
    </div>
  );
}
