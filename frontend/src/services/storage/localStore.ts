/*
 * Prototype persistence: JSON in the browser's LocalStorage under one namespace.
 *
 * Only the service files in src/services/ import this. Screens never do, so when the data moves to
 * SAP (through the backend) only those services change. LocalStorage is per browser and per origin,
 * is readable by anyone using the machine, and is NOT a place for real customer data.
 */
const NS = 'lmsc.';

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(NS + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(NS + key, JSON.stringify(value));
  } catch {
    throw new Error('Could not save to local storage. It may be full or disabled in this browser.');
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(NS + key);
  } catch {
    /* nothing to remove */
  }
}
