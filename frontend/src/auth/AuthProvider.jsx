import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './authContext.js';
import { getSession, login, logout } from '../services/authService.js';

const ENDED = 'Your session has ended. Sign in again.';
const PING_EVERY_MS = 60_000;

/*
 * Owns the session. The backend holds the real session (an HttpOnly cookie), so on load we ask it who we
 * are. While the person is active we ping it about once a minute, which keeps the idle timer alive and
 * shows the sign-in screen as soon as the server says the session is over.
 */
export default function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, notice: '' });
  const lastPing = useRef(0);

  useEffect(() => {
    let live = true;
    getSession()
      .then(({ user }) => live && setState({ status: 'authed', user, notice: '' }))
      .catch(() => live && setState({ status: 'anon', user: null, notice: '' }));
    return () => {
      live = false;
    };
  }, []);

  const authed = state.status === 'authed';
  useEffect(() => {
    if (!authed) return undefined;
    const onActivity = () => {
      if (Date.now() - lastPing.current < PING_EVERY_MS) return;
      lastPing.current = Date.now();
      getSession().catch((err) => {
        if (err.status === 401) setState({ status: 'anon', user: null, notice: ENDED });
      });
    };
    lastPing.current = Date.now();
    const events = ['pointerdown', 'keydown', 'focus'];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, onActivity));
  }, [authed]);

  const signIn = useCallback(async (username, password, captchaId, captcha) => {
    const { user } = await login(username, password, captchaId, captcha);
    setState({ status: 'authed', user, notice: '' });
    return user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logout();
    } catch {
      /* The cookie is cleared server-side when reachable; the local state is dropped either way. */
    }
    setState({ status: 'anon', user: null, notice: '' });
  }, []);

  const value = useMemo(() => ({ ...state, signIn, signOut }), [state, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
