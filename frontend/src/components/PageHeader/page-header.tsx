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
    <header className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-l-[3px] border-line border-l-primary bg-surface px-4 py-2.5 shadow-card">
      {Icon && (
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-white">
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        {breadcrumb.length > 0 && (
          <nav aria-label="Breadcrumb" className="text-xs leading-tight text-ink-tertiary">
            {breadcrumb.join(' › ')}
          </nav>
        )}
        <h1 className="truncate text-xl font-semibold leading-tight text-ink">{title}</h1>
        {description && <p className="text-sm text-ink-secondary">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
