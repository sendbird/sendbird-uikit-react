import './App.css'

import SBProvider from '@sendbird/uikit-react/SendbirdProvider'
import '@sendbird/uikit-react/dist/index.css'
import CustomizedApp from './CustomizedApp'

import { APP_ID } from './const'
import useSampleLogin, { userListQuery } from './useSampleLogin'

function App() {
  const { user, eventHandlers, loginForm } = useSampleLogin()
  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    )
  }
  if (!user) return loginForm
  return (
    <SBProvider
      appId={APP_ID}
      userId={user.userId}
      nickname={user.nickname}
      accessToken={user.accessToken}
      userListQuery={userListQuery}
      eventHandlers={eventHandlers}
    >
      <CustomizedApp />
    </SBProvider>
  )
}

export default App
