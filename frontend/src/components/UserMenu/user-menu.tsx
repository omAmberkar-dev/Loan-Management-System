import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { useAuth } from '../../auth/authContext';
import useDismiss from '../../hooks/useDismiss';

/* The round avatar in the top bar: opens a menu with Profile and Sign out. */
export default function UserMenu() {
  const { user, signOut: endSession } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  const name = user?.name || user?.username || 'User';
  const itemClass =
    'flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm text-ink-secondary ' +
    'hover:bg-surface-hover hover:text-ink';

  // RequireAuth sends the person to /login once the session is gone.
  function signOut() {
    setOpen(false);
    void endSession();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-white hover:bg-primary-hover"
      >
        {name.charAt(0).toUpperCase()}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-40 w-56 rounded-md border border-line bg-surface p-1 shadow-dialog"
        >
          <div className="border-b border-divider px-3 py-2">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            {user?.username && <p className="truncate text-xs text-ink-tertiary">{user.username}</p>}
          </div>
          <Link to="/profile" role="menuitem" onClick={close} className={itemClass}>
            <UserRound size={16} aria-hidden="true" />
            Profile
          </Link>
          <button type="button" role="menuitem" onClick={signOut} className={itemClass}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
