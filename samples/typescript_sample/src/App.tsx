import './App.css'
import '@sendbird/uikit-react/dist/index.css'

import React from 'react'

import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider'
import GroupChannelList from '@sendbird/uikit-react/GroupChannelList'
import GroupChannel from '@sendbird/uikit-react/GroupChannel'

import { APP_ID } from './const'
import useSampleLogin, { userListQuery } from './useSampleLogin'

function App() {
  const { user, eventHandlers, loginForm } = useSampleLogin()
  const [currentChannelUrl, setCurrentChannelUrl] = React.useState<string>()

  if (!APP_ID) return <p>Set APP_ID in const.ts</p>
  if (!user) return loginForm

  return (
    <div className="App">
      <SendbirdProvider
        appId={APP_ID}
        userId={user.userId}
        nickname={user.nickname}
        accessToken={user.accessToken}
        userListQuery={userListQuery}
        eventHandlers={eventHandlers}
      >
      <>
          <div className="sendbird-app__channellist-wrap">
              <GroupChannelList
                  selectedChannelUrl={currentChannelUrl}
                  onChannelCreated={(channel) => {
                      setCurrentChannelUrl(channel.url)
                  }}
                  onChannelSelect={(channel) => {
                      setCurrentChannelUrl(channel?.url)
                  }}
              />
          </div>
          <div className="sendbird-app__conversation-wrap">
              <GroupChannel channelUrl={currentChannelUrl!}/>
          </div>
      </>
      </SendbirdProvider>
    </div>
  )
}

export default App
