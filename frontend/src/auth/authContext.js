import { createContext, useContext } from 'react';

/* The signed-in session, shared by every screen. Provided by AuthProvider. */
export const AuthContext = createContext(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
