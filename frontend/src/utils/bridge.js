/*
 * The email this browser uses for SAP Bridge (bridge mode only): the machine that is signed in to the SAP Bridge app
 * with this email makes this user's SAP calls. Kept in this browser (localStorage); apiClient.js sends it on every
 * request as X-Bridge-User. It is an address, not a secret.
 */
const KEY = 'lms.bridgeEmail';

export function getBridgeEmail() {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function setBridgeEmail(email) {
  try {
    if (email) localStorage.setItem(KEY, email);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the email lasts until the page is reloaded.
  }
}
