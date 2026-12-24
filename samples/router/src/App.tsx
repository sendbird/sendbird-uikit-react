import './App.css'

import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider'
import { RouterProvider } from 'react-router-dom'
import { router as mobileRouter } from './MobileLayout/Router'
import { router as desktopRouter } from './DesktopLayout/Router'
import { APP_ID } from './const'
import useSampleLogin, { userListQuery } from './useSampleLogin'

function App() {
  const { user, eventHandlers, loginForm } = useSampleLogin()
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  if (!APP_ID) return <p>Set APP_ID in const.ts</p>
  if (!user) return loginForm

  return (
    <div className="sendbird-app">
      <SendbirdProvider
        appId={APP_ID}
        userId={user.userId}
        nickname={user.nickname}
        accessToken={user.accessToken}
        userListQuery={userListQuery}
        eventHandlers={eventHandlers}
        breakpoint={isMobile}
      >
        <RouterProvider router={isMobile ? mobileRouter : desktopRouter} />
      </SendbirdProvider>
    </div>
  )
}

export default App
