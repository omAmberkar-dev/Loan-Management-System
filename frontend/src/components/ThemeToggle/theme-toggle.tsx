import { useState } from 'react';
import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import type { Theme } from '../../types';
import { changeTheme, getTheme } from '../../utils/theme';

/* Round day / night switch. Shows the theme you would switch to. The page changes with a circle growing from the switch. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setCurrent] = useState<Theme>(getTheme);
  const dark = theme === 'dark';

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const next: Theme = dark ? 'light' : 'dark';
    const box = event.currentTarget.getBoundingClientRect();
    // flushSync puts the new icon into the same frame the browser captures as the "after" picture.
    changeTheme(next, { x: box.left + box.width / 2, y: box.top + box.height / 2 }, () => flushSync(() => setCurrent(next)));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? 'Switch to day theme' : 'Switch to night theme'}
      title={dark ? 'Day' : 'Night'}
      className={[
        'grid size-8 place-items-center rounded-full border border-line bg-surface text-ink shadow-card',
        'hover:text-primary',
        className,
      ].join(' ')}
    >
      {dark ? <Sun key="sun" size={15} aria-hidden="true" className="theme-icon-in" /> : <Moon key="moon" size={15} aria-hidden="true" className="theme-icon-in" />}
    </button>
  );
}
