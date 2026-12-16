import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

/*
 * What a card or table shows when it has nothing to list: an icon, a title, one line on what to do next,
 * and optionally the action that does it.
 */
interface EmptyStateProps {
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export default function EmptyState({ title = 'Nothing to show', children, action, className = '' }: EmptyStateProps) {
  return (
    <div className={['flex flex-col items-center gap-2 px-5 py-10 text-center', className].join(' ')}>
      <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
        <Inbox size={22} aria-hidden="true" />
      </span>
      <strong className="text-lg font-semibold text-ink">{title}</strong>
      {children && <p className="max-w-sm text-sm text-ink-secondary">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
