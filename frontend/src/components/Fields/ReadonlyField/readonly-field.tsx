import { Lock } from 'lucide-react';

/*
 * A value the system fills in. Grey surface, dashed border and a lock, so it reads as "comes from the system".
 * `amount` right-aligns figures. `hint` shows a line underneath.
 */
interface ReadonlyFieldProps {
  label: string;
  value: string;
  amount?: boolean;
  hint?: string;
  className?: string;
}

export default function ReadonlyField({ label, value, amount = false, hint, className = '' }: ReadonlyFieldProps) {
  return (
    <div className={['flex min-w-0 flex-col gap-1', className].join(' ')}>
      <span className="text-xs font-semibold text-ink-secondary">{label}</span>
      <div className="flex h-[var(--spacing-control)] items-center gap-2 rounded-sm border border-dashed border-line-strong bg-surface-readonly px-2.5 text-md text-ink-secondary">
        <Lock size={13} aria-hidden="true" />
        <span className={['min-w-0 truncate', amount ? 'ml-auto tabular-nums' : ''].join(' ')}>{value}</span>
      </div>
      {hint && <p className="text-xs text-ink-tertiary">{hint}</p>}
    </div>
  );
}
