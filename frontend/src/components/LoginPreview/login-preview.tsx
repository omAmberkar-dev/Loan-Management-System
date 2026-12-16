import type { LucideIcon } from 'lucide-react';
import { Banknote, Building2, Gauge, LayoutDashboard, Users, FileCheck2, HandCoins } from 'lucide-react';

/*
 * A small, decorative preview of the workspace for the sign-in page: a window with its sidebar, three KPI cards and a bar chart.
 * The figures are illustrations only, not SAP data. Hidden from screen readers.
 */
const NAV: [label: string, icon: LucideIcon, active: boolean][] = [
  ['Overview', LayoutDashboard, true],
  ['Customers', Users, false],
  ['Sanctions', FileCheck2, false],
  ['Drawdowns', HandCoins, false],
];

const KPIS = [
  { label: 'Sanctioned limit', value: '573.00 Cr', icon: Building2, tile: 'bg-primary-soft text-primary', dot: 'bg-primary', rail: 'bg-primary' },
  { label: 'Available limit', value: '410.00 Cr', icon: Gauge, tile: 'bg-success-soft text-success', dot: 'bg-success', rail: 'bg-success' },
  { label: 'Outstanding', value: '289.00 Cr', icon: Banknote, tile: 'bg-surface-head text-dark-blue', dot: 'bg-dark-blue', rail: 'bg-dark-blue' },
];

const BARS: [label: string, width: number, colour: string][] = [
  ['Current', 78, 'bg-success'],
  ['1 – 30 days', 52, 'bg-primary'],
  ['31 – 90 days', 28, 'bg-warning'],
  ['Above 90 days', 10, 'bg-error'],
];

export default function LoginPreview() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-line bg-surface shadow-card"
    >
      <div className="flex items-center gap-1.5 border-b border-line bg-surface-subtle px-3 py-2">
        <span className="size-2 rounded-full bg-error-fill" />
        <span className="size-2 rounded-full bg-warning" />
        <span className="size-2 rounded-full bg-success" />
        <em className="ml-auto text-xs not-italic text-ink-tertiary">Sample preview</em>
      </div>

      <div className="grid grid-cols-[9.5rem_minmax(0,1fr)]">
        <div className="grid content-start gap-1 border-r border-line bg-surface-subtle p-3">
          {NAV.map(([label, Icon, active]) => (
            <b
              key={label}
              className={[
                'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold',
                active ? 'bg-primary-soft text-primary' : 'text-ink-secondary',
              ].join(' ')}
            >
              <Icon size={13} />
              {label}
            </b>
          ))}
        </div>

        <div className="flex flex-col gap-3 p-3">
          <div className="grid grid-cols-3 gap-2.5">
            {KPIS.map(({ label, value, icon: Icon, tile, dot, rail }) => (
              <div key={label} className="relative overflow-hidden rounded-md border border-line bg-surface p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
                      <i className={['size-1.5 rounded-full', dot].join(' ')} />
                      <span className="truncate">{label}</span>
                    </p>
                    <p className="mt-1.5 text-lg font-semibold tabular-nums text-ink">{value}</p>
                  </div>
                  <span className={['grid size-7 shrink-0 place-items-center rounded-sm', tile].join(' ')}>
                    <Icon size={14} />
                  </span>
                </div>
                <span className={['absolute inset-x-0 bottom-0 h-0.5', rail].join(' ')} />
              </div>
            ))}
          </div>

          <div className="rounded-md border border-line p-3">
            <p className="mb-2 text-xs font-semibold text-ink">Outstanding by days past due</p>
            <div className="grid gap-2">
              {BARS.map(([label, width, colour]) => (
                <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2 text-xs text-ink-secondary">
                  <span>{label}</span>
                  <span className="h-2 rounded-full bg-surface-readonly">
                    <span className={['block h-full rounded-full', colour].join(' ')} style={{ width: `${width}%` }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
