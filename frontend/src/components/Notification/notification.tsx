import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';

/* An inline message: the tone sets its colour and icon, so the meaning does not rely on colour alone. */
export type NotificationTone = 'success' | 'warning' | 'error' | 'info';

const tones: Record<NotificationTone, { box: string; Icon: typeof Info }> = {
  success: { box: 'border-success-border bg-success-soft text-success', Icon: CheckCircle2 },
  warning: { box: 'border-warning-border bg-warning-soft text-ink', Icon: TriangleAlert },
  error: { box: 'border-error-border bg-error-soft text-error', Icon: AlertCircle },
  info: { box: 'border-primary-soft-border bg-primary-soft text-primary', Icon: Info },
};

interface NotificationProps {
  tone?: NotificationTone;
  children: ReactNode;
  onDismiss?: () => void;
}

export default function Notification({ tone = 'info', children, onDismiss }: NotificationProps) {
  const { box, Icon } = tones[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={['flex items-start gap-2 rounded-md border px-3 py-2 text-sm', box].join(' ')}>
      <Icon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-ink-secondary hover:text-ink">×</button>
      )}
    </div>
  );
}
