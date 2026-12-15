import { Menu } from 'lucide-react';
import logo from '../../assets/fs-logo.png';

/* The white top bar of every signed-in page, as in the reference UI. */
export default function Navbar({ onMenuClick }) {
  return (
    <header className="sticky top-0 z-30 flex h-[var(--spacing-topbar)] items-center gap-3 border-b border-line bg-surface px-4">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Toggle navigation"
        className="grid size-8 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover lg:hidden"
      >
        <Menu size={18} />
      </button>
      <div className="flex items-center gap-3">
        <img src={logo} alt="Fourth Signal" className="h-7 w-auto" />
        <span className="hidden border-l border-line pl-3 text-sm font-semibold text-dark-blue sm:inline">
          Loan Management System
        </span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span
          className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-white"
          aria-label="Signed-in user"
        >
          U
        </span>
      </div>
    </header>
  );
}
