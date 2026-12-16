import { LogOut, Menu } from 'lucide-react';
import logo from '../../assets/fs-logo.png';
import { useAuth } from '../../auth/authContext.js';
import { Badge } from '../ui';

/* The white top bar of every signed-in page, as in the reference UI. */
export default function Navbar({ onMenuClick }) {
  const { user, signOut } = useAuth();
  const initials = (user?.name ?? user?.username ?? '?').trim().charAt(0).toUpperCase();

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
        <span className="border-l border-line pl-3 text-sm font-semibold text-dark-blue">LMS Central</span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <div className="hidden text-right leading-tight sm:block">
          <div className="text-sm font-semibold text-ink">{user?.name}</div>
          <div className="text-xs text-ink-secondary">{user?.username}</div>
        </div>
        <Badge tone="info">{user?.roleLabel}</Badge>
        <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-white" aria-hidden="true">
          {initials}
        </span>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-line-strong px-2.5 text-sm font-medium text-ink hover:bg-surface-hover"
        >
          <LogOut size={15} aria-hidden="true" /> Sign out
        </button>
      </div>
    </header>
  );
}
