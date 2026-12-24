import { useMemo, useState } from 'react';
import type { ComponentProps, CSSProperties, FormEvent } from 'react';
import SendbirdProvider from '@sendbird/uikit-react/SendbirdProvider';
import { TEST_USERS } from './const';

type ProviderProps = ComponentProps<typeof SendbirdProvider>;
type UserListQuery = ReturnType<NonNullable<ProviderProps['userListQuery']>>;
type UserList = Awaited<ReturnType<UserListQuery['next']>>;
type SampleUser = { userId: string; accessToken: string; nickname: string };

// Shows TEST_USERS instead of requesting the user list of your application.
// UIKit calls this each time it opens the user list, so it returns a new query every time.
export const userListQuery = (): UserListQuery => {
  let hasNext = true;
  return {
    get hasNext() {
      return hasNext;
    },
    isLoading: false,
    next: async () => {
      hasNext = false;
      return TEST_USERS as unknown as UserList;
    },
  };
};

// Asks for a user ID and an access token before the sample connects to Sendbird.
// The access token stays only in memory. Don't save it in code, files, URLs, or browser storage.
export default function useSampleLogin() {
  const [user, setUser] = useState<SampleUser | null>(null);
  const [lastUser, setLastUser] = useState({ userId: '', nickname: '' });
  const [error, setError] = useState('');

  // Returns to the form when UIKit can't connect, for example because the access token is wrong.
  const eventHandlers = useMemo<NonNullable<ProviderProps['eventHandlers']>>(
    () => ({
      connection: {
        onFailed: (e) => {
          setError(e?.message || 'Failed to log in.');
          setUser(null);
        },
      },
    }),
    [],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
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

  return { user, eventHandlers, loginForm };
}

const formStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  width: 280,
  margin: '80px auto',
  textAlign: 'left',
  fontFamily: 'sans-serif',
};
const labelStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4 };
const inputStyle = { padding: 8 };
const errorStyle = { margin: 0, color: '#c0392b' };
