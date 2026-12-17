import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/authContext';
import { can } from '../../auth/permissions';
import { NAV_SECTIONS } from './navigation';

/*
 * Sidebar: grouped sections, the active page marked with a blue tint. A link shows only if the user holds
 * the grant it needs. On phones it slides in over the page (open prop, closed by onClose).
 * On desktop it is LAS’s auto-collapsing rail: folded to icons, it opens while the pointer is over it or
 * keyboard focus is inside, and the page beside it narrows to make room, then widens back when it folds.
 */
interface SideBarProps {
  open: boolean;
  onClose: () => void;
}

export default function SideBar({ open, onClose }: SideBarProps) {
  const { user } = useAuth();
  const sections = NAV_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((i) => !i.needs || can(user, ...i.needs)),
  })).filter((s) => s.items.length > 0);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 top-[var(--spacing-topbar)] z-30 bg-ink/20 lg:hidden"
        />
      )}
      <aside
        className={[
          'group fixed left-0 top-[var(--spacing-topbar)] bottom-0 z-40 w-[var(--spacing-sidebar)] overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          'border-r border-line bg-surface p-3 transition-[transform,width] duration-200',
          'lg:sticky lg:top-[var(--spacing-topbar)] lg:bottom-auto lg:h-[calc(100vh-var(--spacing-topbar))] lg:shrink-0 lg:self-start',
          'lg:w-16 lg:hover:w-[var(--spacing-sidebar)] lg:focus-within:w-[var(--spacing-sidebar)]',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        {sections.map((section) => (
          <div key={section.label} className="mb-4">
            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-tertiary whitespace-nowrap lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
              {section.label}
            </p>
            <ul className="space-y-0.5">
              {section.items.map(({ label, path, icon: Icon }) => (
                <li key={path}>
                  <NavLink
                    to={path}
                    end
                    onClick={onClose}
                    className={({ isActive }) =>
                      [
                        'flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-primary-soft font-semibold text-primary'
                          : 'text-ink-secondary hover:bg-surface-hover hover:text-ink',
                      ].join(' ')
                    }
                  >
                    <Icon size={16} className="shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap lg:opacity-0 lg:transition-opacity lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">{label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </aside>
    </>
  );
}
