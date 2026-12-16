import type { ReactNode } from 'react';

/*
 * Card: the surface every page is built from. White, 1px border, optional
 * header with title and action, then content.
 */
interface CardProps {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function Card({ title, action, children, className = '' }: CardProps) {
  return (
    <section
      className={[
        'rounded-lg border border-line bg-surface shadow-card',
        className,
      ].join(' ')}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 border-b border-divider px-5 py-3">
          {title && <h3 className="text-lg font-semibold text-ink">{title}</h3>}
          {action}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
