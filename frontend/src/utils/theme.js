/*
 * Day / night theme. The choice is kept in this browser (localStorage) and applied as data-theme on <html>,
 * where the dark tokens in index.css take over. Call applyTheme(getTheme()) once at start-up (main.jsx).
 */
const KEY = 'lms.theme';

export function getTheme() {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice lasts until the tab closes.
  }
  applyTheme(theme);
}
