import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { clearUser, getUser } from '../../utils/session.js';

/* The round avatar in the navbar: opens a menu with Profile and Sign out. */
export default function UserMenu() {
  const navigate = useNavigate();
  const user = getUser();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const name = user?.name || user?.username || 'User';
  const itemClass =
    'flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm text-ink-secondary ' +
    'hover:bg-surface-hover hover:text-ink';

  function signOut() {
    clearUser();
    setOpen(false);
    navigate('/login', { replace: true });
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
          <Link to="/profile" role="menuitem" onClick={() => setOpen(false)} className={itemClass}>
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
