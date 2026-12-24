import './styles.css';
import '@sendbird/uikit-react/dist/index.css';
import SendbirdApp from '@sendbird/uikit-react/App';
import { APP_ID, THEME } from './const';
import useSampleLogin, { userListQuery } from './useSampleLogin';

export default function App() {
  const { user, eventHandlers, loginForm } = useSampleLogin();
  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    );
  }
  if (!user) return loginForm;

  return (
    <div className="App">
      <SendbirdApp
        appId={APP_ID}
        userId={user.userId}
        nickname={user.nickname}
        accessToken={user.accessToken}
        userListQuery={userListQuery}
        eventHandlers={eventHandlers}
        theme={THEME}
      />
    </div>
  );
}
