/*
 * Display preferences kept in this browser (LocalStorage): which register columns are shown and in what order, and
 * whether the KPI cards are hidden. This is UI state only. Business data (customers, history, numbers) is never kept
 * here: it lives in SAP and the screens reach it through the backend (see .docs/specs/ARCHITECTURE.md).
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
    // A preference that cannot be saved is not worth stopping the screen for.
  }
}
