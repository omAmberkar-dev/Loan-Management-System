import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

/*
 * A short message in the bottom-right corner that goes away by itself (6 seconds; errors stay until dismissed so the
 * text can be read). Mount it with a new `key` for each message so the timer starts again.
 */
export type ToastTone = 'success' | 'error';

interface ToastProps {
  tone?: ToastTone;
  children: ReactNode;
  onDismiss: () => void;
}

const tones: Record<ToastTone, { box: string; Icon: typeof CheckCircle2 }> = {
  success: { box: 'border-success-border bg-success-soft text-success', Icon: CheckCircle2 },
  error: { box: 'border-error-border bg-error-soft text-error', Icon: AlertCircle },
};

export default function Toast({ tone = 'success', children, onDismiss }: ToastProps) {
  useEffect(() => {
    if (tone === 'error') return undefined;
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [tone, onDismiss]);

  const { box, Icon } = tones[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={['fixed bottom-4 right-4 z-[70] flex max-w-sm items-start gap-2 rounded-md border px-4 py-2.5 text-sm shadow-dialog', box].join(' ')}
    >
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-ink-secondary hover:text-ink">
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
