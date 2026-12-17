import { Menu } from 'lucide-react';
import logo from '../../assets/fs-logo.png';
import { useAuth } from '../../auth/authContext';
import Badge from '../Badge';
import SapBridgeChip from '../SapBridgeChip';
import ThemeToggle from '../ThemeToggle';
import UserMenu from '../UserMenu';

/* The white top bar of every signed-in page, as in the reference UI. */
export default function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user } = useAuth();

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
        <span className="flex flex-col border-l border-line pl-3 leading-tight">
          <span className="text-sm font-semibold text-dark-blue">Loan Management System</span>
          <span className="text-xs text-ink-tertiary">Lending operations</span>
        </span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <SapBridgeChip />
        <ThemeToggle />
        <div className="hidden text-right leading-tight sm:block">
          <div className="text-sm font-semibold text-ink">{user?.name}</div>
          <div className="text-xs text-ink-secondary">{user?.username}</div>
        </div>
        {user?.roleLabel && <Badge tone="info">{user.roleLabel}</Badge>}
        <UserMenu />
      </div>
    </header>
  );
}
