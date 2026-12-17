/*
 * A row of tab buttons, as in the reference UI. The first tab is active when none is selected.
 * `count` on a tab shows a small badge after its title when above zero; `countLabel` is read by screen readers.
 * `sub`: the smaller row used inside a stage.
 */
export interface TabItem {
  id: string;
  label: string;
  count?: number;
  countLabel?: string;
  /* A tab that cannot be opened yet: shown, dimmed, and not clickable. */
  disabled?: boolean;
}

interface TabsProps {
  items: TabItem[];
  active?: string;
  onSelect: (id: string) => void;
  sub?: boolean;
}

export default function Tabs({ items, active, onSelect, sub = false }: TabsProps) {
  const current = active ?? items[0]?.id;
  return (
    <div role="tablist" className={['flex flex-wrap gap-1 border-b border-line', sub ? 'text-sm' : 'text-md'].join(' ')}>
      {items.map((item) => {
        const selected = item.id === current;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            disabled={item.disabled}
            onClick={() => onSelect(item.id)}
            className={[
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 font-medium transition-colors',
              selected ? 'border-primary text-primary' : 'border-transparent text-ink-secondary hover:text-ink',
              item.disabled ? 'cursor-not-allowed opacity-40 hover:text-ink-secondary' : '',
            ].join(' ')}
          >
            {item.label}
            {item.count !== undefined && item.count > 0 && (
              <span
                aria-label={item.countLabel ?? `${item.count} need attention`}
                className="rounded-xs bg-primary-soft px-1.5 text-xs font-semibold text-primary"
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
