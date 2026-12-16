/*
 * The signed-in user, kept in this tab only (sessionStorage). Holds the name and roles for display, never a password.
 * Replace with the real session once SAP sign-in issues one; screens only call these three functions.
 */
import type { SessionUser } from '../types';

const KEY = 'lms.user';

export function getUser(): SessionUser | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as SessionUser | null;
  } catch {
    return null;
  }
}

export function setUser(user: SessionUser): void {
  sessionStorage.setItem(KEY, JSON.stringify(user));
}

export function clearUser(): void {
  sessionStorage.removeItem(KEY);
}
