import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  /* Blue header band with white type (the LAS workflow dialogs). Off by default. */
  band?: boolean;
}

/* Centred dialog over a dim backdrop. Esc or the backdrop closes it. */
export default function Modal({ open, title, subtitle, onClose, footer, children, wide = false, band = false }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-3 sm:p-6">
      <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={[
          'relative flex max-h-full w-full flex-col rounded-xl border border-line bg-surface shadow-dialog outline-none',
          wide ? 'max-w-4xl' : 'max-w-lg',
        ].join(' ')}
      >
        <header
          className={[
            'flex items-start justify-between gap-4 border-b px-5 py-3',
            band ? 'border-primary bg-primary' : 'border-divider',
          ].join(' ')}
        >
          <div className="min-w-0">
            <h2 className={['truncate text-lg font-semibold', band ? 'text-white' : 'text-ink'].join(' ')}>{title}</h2>
            {subtitle && <p className={band ? 'text-sm text-white/80' : 'text-sm text-ink-secondary'}>{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={['grid size-7 place-items-center rounded-sm', band ? 'text-white hover:bg-primary-hover' : 'text-ink-secondary hover:bg-surface-hover'].join(' ')}
          >
            <X size={16} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-divider px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
