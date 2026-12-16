/*
 * The email this browser uses for SAP Bridge (bridge mode only): the machine that is signed in to the SAP Bridge app
 * with this email makes this user's SAP calls. Kept in this browser (localStorage); apiClient.ts sends it on every
 * request as X-Bridge-User. It is an address, not a secret.
 */
const KEY = 'lms.bridgeEmail';
export const CHANGED_EVENT = 'lms:bridge-email';

export function getBridgeEmail(): string {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function setBridgeEmail(email: string): void {
  try {
    if (email) localStorage.setItem(KEY, email);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the email lasts until the page is reloaded.
  }
  // Tells other parts of the page (the sign-in warning) to check again at once.
  window.dispatchEvent(new Event(CHANGED_EVENT));
}
