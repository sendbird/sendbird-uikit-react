import './styles.css';
import '@sendbird/uikit-react/dist/index.css';
import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider';
import { APP_ID, USER_ID, NICKNAME } from './const';
import CustomizedApp from './CustomizedAppHOC';
// Replace the above with the below to use hooks instead of Higher Order Components
// import CustomizedApp from './CustomizedAppHook'

export default function App() {
  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    );
  }

  return (
    <div className="app-wrapper">
      <SendbirdProvider appId={APP_ID} userId={USER_ID} nickname={NICKNAME}>
        <CustomizedApp />
      </SendbirdProvider>
    </div>
  );
}
