/*
 * Day / night theme. The choice is kept in this browser (localStorage) and applied as data-theme on <html>,
 * where the dark tokens in index.css take over. Call applyTheme(getTheme()) once at start-up (main.tsx).
 */
import type { Theme } from '../types';

const KEY = 'lms.theme';

export function getTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

export function setTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice lasts until the tab closes.
  }
  applyTheme(theme);
}

/*
 * Switches the theme with a short animation: the new theme is revealed as a circle growing from `origin` (the switch),
 * using the browser's view transitions. Without them, or with reduced motion set, the colours fade (or just change).
 * `onApply` runs at the moment the page changes, so the switch's own icon can change in the same frame.
 */
const DURATION_MS = 650;

export function changeTheme(next: Theme, origin?: { x: number; y: number }, onApply?: () => void): void {
  const apply = () => {
    setTheme(next);
    onApply?.();
  };
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced) {
    apply();
    return;
  }

  if (typeof document.startViewTransition !== 'function') {
    root.classList.add('theme-fade');
    apply();
    window.setTimeout(() => root.classList.remove('theme-fade'), 450);
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  const transition = document.startViewTransition(apply);
  transition.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: DURATION_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {
      // The transition was skipped (for example the tab was hidden): the theme has changed already.
    });
}
