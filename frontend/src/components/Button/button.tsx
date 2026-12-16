import type { ButtonHTMLAttributes } from 'react';

/*
 * Button hierarchy, as in the reference UI:
 *   primary (default)  blue fill, white text: the one main action on a screen
 *   secondary          blue outline: cancel, back, view
 *   danger             red fill, white text: delete, reject
 *   warning            amber fill, black text: push back / reverse
 */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'warning';
export type ButtonSize = 'sm' | 'md';

const base =
  'inline-flex items-center justify-center gap-2 rounded-sm border font-medium whitespace-nowrap ' +
  'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const sizes: Record<ButtonSize, string> = {
  sm: 'h-[var(--spacing-control-sm)] px-3 text-sm',
  md: 'h-[var(--spacing-control)] px-4 text-md',
};

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary border-primary text-white hover:bg-primary-hover hover:border-primary-hover active:bg-primary-active',
  secondary: 'bg-transparent border-primary text-ink hover:bg-primary-soft',
  danger: 'bg-error-fill border-error-fill text-white hover:opacity-90',
  warning: 'bg-warning border-warning text-black hover:opacity-90',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[base, sizes[size], variants[variant], className].join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
