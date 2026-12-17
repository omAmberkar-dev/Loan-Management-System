/*
 * The LAS KPI row: cards with a label, the figure, a caption and (optionally) a tone rail along the foot.
 * A card with no value yet shows a dash: the screen is not connected to SAP, so no figure is invented.
 */
export interface Kpi {
  label: string;
  value?: string;
  caption?: string;
  tone?: 'primary' | 'success' | 'warning' | 'error';
}

const TONE = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', error: 'bg-error' } as const;

export default function KpiCards({ items }: { items: Kpi[] }) {
  return (
    <div className={`grid grid-cols-2 gap-3 ${items.length >= 6 ? 'lg:grid-cols-3 xl:grid-cols-6' : items.length >= 4 ? 'lg:grid-cols-4' : items.length === 3 ? 'lg:grid-cols-3' : ''}`}>
      {items.map((k) => (
        <div key={k.label} className="relative flex flex-col gap-0.5 overflow-hidden rounded-lg border border-line bg-surface px-3.5 pb-2.5 pt-2">
          <span className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
            {k.tone && <i className={`size-2 rounded-full ${TONE[k.tone]}`} aria-hidden="true" />}
            {k.label}
          </span>
          <strong className="text-xl font-medium leading-tight tabular-nums text-ink">{k.value ?? '—'}</strong>
          {k.caption && <small className="text-xs text-ink-tertiary">{k.caption}</small>}
        </div>
      ))}
    </div>
  );
}
