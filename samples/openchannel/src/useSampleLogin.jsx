import { useMemo, useRef, useState } from 'react';

// Asks for a user ID and an access token before the sample connects to Sendbird.
// The access token stays only in memory. Don't save it in code, files, URLs, or browser storage.
export default function useSampleLogin() {
  const [user, setUser] = useState(null);
  const [lastUser, setLastUser] = useState({ userId: '', nickname: '' });
  const [error, setError] = useState('');
  const sdkRef = useRef(null);

  // Returns nothing, so no session handler is set. This only keeps the SDK to close it in `onFailed`.
  const configureSession = useMemo(
    () => (sdk) => {
      sdkRef.current = sdk;
    },
    [],
  );

  // Returns to the form when UIKit can't connect, for example because the access token is wrong.
  const eventHandlers = useMemo(
    () => ({
      connection: {
        onFailed: async (e) => {
          // The connection may already be open, for example when only the nickname is rejected.
          await sdkRef.current?.disconnect().catch(() => {});
          setError(e?.message || 'Failed to log in.');
          setUser(null);
        },
      },
    }),
    [],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const userId = String(form.get('userId')).trim();
    const accessToken = String(form.get('accessToken')).trim();
    const nickname = String(form.get('nickname')).trim();
    if (!userId || !accessToken) {
      setError('Enter a user ID and an access token.');
      return;
    }
    setError('');
    setLastUser({ userId, nickname });
    setUser({ userId, accessToken, nickname });
  };

  const loginForm = (
    <form className="sample-login" onSubmit={handleSubmit} style={formStyle}>
      <label style={labelStyle}>
        User ID
        <input name="userId" defaultValue={lastUser.userId} autoComplete="off" required style={inputStyle} />
      </label>
      <label style={labelStyle}>
        Access token
        <input name="accessToken" type="password" autoComplete="off" required style={inputStyle} />
      </label>
      <label style={labelStyle}>
        Nickname (optional)
        <input name="nickname" defaultValue={lastUser.nickname} autoComplete="off" style={inputStyle} />
      </label>
      <button type="submit">Log in</button>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
    </form>
  );

  return { user, eventHandlers, configureSession, loginForm };
}

const formStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  width: 280,
  margin: '80px auto',
  textAlign: 'left',
  fontFamily: 'sans-serif',
};
const labelStyle = { display: 'flex', flexDirection: 'column', gap: 4 };
const inputStyle = { padding: 8 };
const errorStyle = { margin: 0, color: '#c0392b' };
