/*
 * Form controls at the design-system size (32px, 13px text). `error` shows a red border and, when it is a
 * message rather than the plain "mandatory" notice, the text underneath (as in the reference HTML).
 */
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import type { MasterItem } from '../../../types/customer.ts';
import { controlClass as control } from '../controlClass.ts';

const tone = (error: unknown): string => (error ? 'border-error' : 'border-line-strong');

interface FieldProps {
  label?: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
  htmlFor?: string;
}

export function Field({ label, required, error, hint, className = '', children, htmlFor }: FieldProps) {
  const showMessage = error && error !== 'This field is mandatory';
  return (
    <div className={['flex min-w-0 flex-col gap-1', className].join(' ')}>
      {label && (
        <label htmlFor={htmlFor} className="text-xs font-semibold text-ink-secondary">
          {label}
          {required && <span className="text-error"> *</span>}
        </label>
      )}
      {children}
      {showMessage && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-ink-tertiary">{hint}</p>}
    </div>
  );
}

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string | boolean;
}

export function TextInput({ error, className = '', ...props }: TextInputProps) {
  return <input className={[control, tone(error), className].join(' ')} aria-invalid={!!error} {...props} />;
}

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  error?: string | boolean;
  options?: MasterItem[];
  placeholder?: string;
}

export function SelectInput({ error, options = [], placeholder = 'Select', className = '', ...props }: SelectInputProps) {
  return (
    <select className={[control, tone(error), className].join(' ')} aria-invalid={!!error} {...props}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.code} value={o.code}>
          {o.desc}
        </option>
      ))}
    </select>
  );
}
