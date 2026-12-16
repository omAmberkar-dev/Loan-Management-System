import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, setTheme } from '../../utils/theme';

/* Round day / night switch. Shows the theme you would switch to. */
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setCurrent] = useState(getTheme);
  const dark = theme === 'dark';

  function toggle() {
    const next = dark ? 'light' : 'dark';
    setTheme(next);
    setCurrent(next);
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
      {dark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
    </button>
  );
}
