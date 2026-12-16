import type { InputHTMLAttributes } from 'react';

/*
 * Input: one labelled text field, as in the reference UI. Shows an error line under the field when `error` is set.
 * Pass `id` so the label is linked to the field.
 */
interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export default function Input({ label, id, error, required, className = '', ...props }: InputProps) {
  const errorId = error && id ? `${id}-error` : undefined;

  return (
    <div className={['flex flex-col gap-1', className].join(' ')}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-ink-secondary">
          {label}
          {required && <span className="text-error"> *</span>}
        </label>
      )}
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        className={[
          'h-[var(--spacing-control)] rounded-sm border bg-surface px-3 text-md text-ink',
          'placeholder:text-ink-disabled focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
          error ? 'border-error' : 'border-line-strong',
        ].join(' ')}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
