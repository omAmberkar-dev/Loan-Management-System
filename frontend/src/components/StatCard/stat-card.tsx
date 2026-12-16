import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/*
 * KPI card: a headline figure with its label, an optional caption and icon tile.
 * `tone` colours the icon tile and the accent rail along the foot: blue, green, amber, red or navy.
 */
export type StatTone = 'blue' | 'green' | 'amber' | 'red' | 'navy';

const tones: Record<StatTone, { tile: string; rail: string }> = {
  blue: { tile: 'bg-primary-soft text-primary', rail: 'bg-primary' },
  green: { tile: 'bg-success-soft text-success', rail: 'bg-success' },
  amber: { tile: 'bg-warning-soft text-ink', rail: 'bg-warning' },
  red: { tile: 'bg-error-soft text-error', rail: 'bg-error' },
  navy: { tile: 'bg-surface-head text-dark-blue', rail: 'bg-dark-blue' },
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  caption?: string;
  icon?: LucideIcon;
  tone?: StatTone;
}

export default function StatCard({ label, value, caption, icon: Icon, tone = 'blue' }: StatCardProps) {
  const colours = tones[tone] ?? tones.blue;

  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-secondary">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold tabular-nums text-ink">{value}</p>
          {caption && <p className="mt-1 text-xs text-ink-tertiary">{caption}</p>}
        </div>
        {Icon && (
          <span className={['grid size-10 shrink-0 place-items-center rounded-md', colours.tile].join(' ')}>
            <Icon size={20} aria-hidden="true" />
          </span>
        )}
      </div>
      <span className={['absolute inset-x-0 bottom-0 h-0.5', colours.rail].join(' ')} aria-hidden="true" />
    </div>
  );
}
