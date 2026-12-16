/*
 * The signed-in user, kept in this tab only (sessionStorage). Holds the name and roles for display, never a password.
 * Replace with the real session once SAP sign-in issues one; screens only call these three functions.
 */
const KEY = 'lms.user';

export function getUser() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function setUser(user) {
  sessionStorage.setItem(KEY, JSON.stringify(user));
}

export function clearUser() {
  sessionStorage.removeItem(KEY);
}
