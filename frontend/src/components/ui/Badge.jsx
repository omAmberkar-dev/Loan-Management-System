/* Status chip: squared corners, as in the reference UI. */
const tones = {
  neutral: 'bg-neutral-soft text-ink-secondary border-neutral-border',
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-ink border-warning-border',
  error: 'bg-error-soft text-error border-error-border',
  info: 'bg-primary-soft text-primary border-primary-soft-border',
};

export default function Badge({ tone = 'neutral', children }) {
  return (
    <span
      className={`inline-flex items-center rounded-xs border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
