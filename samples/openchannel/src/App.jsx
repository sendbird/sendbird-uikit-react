import React from "react";
import Streaming from "./Streaming";
import "./styles.css";

import { APP_ID } from "./const";
import useSampleLogin from "./useSampleLogin";

export default function App() {
  const { user, eventHandlers, configureSession, loginForm } = useSampleLogin();

  if (!APP_ID) {
    return (
      <p>Set APP_ID in const.js</p>
    )
  }
  if (!user) return loginForm;

  return (
    <div className="App">
      <Streaming
        appId={APP_ID}
        userId={user.userId}
        nickname={user.nickname}
        accessToken={user.accessToken}
        eventHandlers={eventHandlers}
        configureSession={configureSession}
      />
    </div>
  );
}
