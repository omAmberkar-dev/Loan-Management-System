import { NavLink } from 'react-router-dom';
import { NAV_SECTIONS } from './navigation';

/*
 * Sidebar: grouped sections, the active page marked with a blue tint.
 * On phones it slides in over the page (open prop, closed by onClose).
 */
interface SideBarProps {
  open: boolean;
  onClose: () => void;
}

export default function SideBar({ open, onClose }: SideBarProps) {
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
          'fixed left-0 top-[var(--spacing-topbar)] bottom-0 z-40 w-[var(--spacing-sidebar)] overflow-y-auto',
          'border-r border-line bg-surface p-3 transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-4">
            <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-tertiary">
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
                    <Icon size={16} aria-hidden="true" />
                    {label}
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
