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
  /* The LAS pop-up look (Change Layout): a pale header with two arches and an optional picture beside the title,
     roomier padding, and `subheader` (such as tabs) under the header, edge to edge. Off by default. */
  soft?: boolean;
  art?: ReactNode;
  subheader?: ReactNode;
}

/* Centred dialog over a dim backdrop. Esc or the backdrop closes it. */
export default function Modal({ open, title, subtitle, onClose, footer, children, wide = false, band = false, soft = false, art, subheader }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);

  // The latest onClose, so a new function on each render does not re-run the effect below and steal focus.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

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
          soft ? 'max-w-[1060px]' : wide ? 'max-w-5xl' : 'max-w-lg',
        ].join(' ')}
      >
        <header
          className={[
            'relative flex shrink-0 items-start justify-between gap-4 border-b',
            soft ? 'items-center overflow-hidden rounded-t-xl border-primary-soft-border bg-gradient-to-r from-primary-soft to-surface px-8 py-3.5' : 'px-5 py-3',
            !soft && (band ? 'border-primary bg-primary' : 'border-divider'),
          ].filter(Boolean).join(' ')}
        >
          {soft && (
            <>
              <span aria-hidden="true" className="pointer-events-none absolute -right-[70px] -top-[150px] size-[245px] rounded-full border-[25px] border-primary/10" />
              <span aria-hidden="true" className="pointer-events-none absolute -right-[35px] -top-[137px] size-[205px] rounded-full border border-surface/70 shadow-[0_0_0_16px_rgb(255_255_255/0.25)]" />
            </>
          )}
          {soft && art && <div className="relative shrink-0">{art}</div>}
          <div className="relative min-w-0 flex-1">
            <h2 className={['truncate text-lg font-semibold', band ? 'text-white' : soft ? 'text-dark-blue' : 'text-ink'].join(' ')}>{title}</h2>
            {subtitle && <p className={band ? 'text-sm text-white/80' : 'text-sm text-ink-secondary'}>{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={['relative grid size-7 place-items-center rounded-sm', band ? 'text-white hover:bg-primary-hover' : 'text-ink-secondary hover:bg-surface-hover'].join(' ')}
          >
            <X size={soft ? 18 : 16} />
          </button>
        </header>
        {subheader}
        <div className={['overflow-y-auto', soft ? 'px-8 py-6' : 'px-5 py-4'].join(' ')}>{children}</div>
        {footer && <footer className={['flex flex-wrap items-center justify-end gap-2 border-t border-divider', soft ? 'px-8 py-3.5' : 'px-5 py-3'].join(' ')}>{footer}</footer>}
      </div>
    </div>
  );
}
