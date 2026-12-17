import type { ReactNode } from 'react';

/*
 * One sub-section of a form: a heading over a fine line, then its fields. No accent bar, no box.
 */
interface SectionProps {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function Section({ title, action, children, className = '' }: SectionProps) {
  return (
    <div className={['flex flex-col gap-3', className].join(' ')}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-divider pb-2">
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
