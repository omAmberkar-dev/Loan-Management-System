import { createContext, useContext } from 'react';
import type { SessionUser } from '../types';

export type AuthStatus = 'loading' | 'authed' | 'anon';

export interface AuthContextValue {
  status: AuthStatus;
  user: SessionUser | null;
  /** Shown on the sign-in page, e.g. when the server ended the session. */
  notice: string;
  signIn: (username: string, password: string, captchaId: string, captcha: string) => Promise<SessionUser>;
  signOut: () => Promise<void>;
}

/* The signed-in session, shared by every screen. Provided by AuthProvider. */
export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
