import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/*
 * Top of every page: icon tile, breadcrumb, title, optional description and actions.
 */
interface PageHeaderProps {
  icon?: LucideIcon;
  breadcrumb?: string[];
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

export default function PageHeader({ icon: Icon, breadcrumb = [], title, description, actions }: PageHeaderProps) {
  return (
    <header className="mb-5 flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface px-5 py-4 shadow-card">
      {Icon && (
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary text-white">
          <Icon size={22} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        {breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-0.5 text-xs text-ink-tertiary">
            {breadcrumb.join(' › ')}
          </nav>
        )}
        <h1 className="truncate text-2xl font-semibold text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-secondary">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
