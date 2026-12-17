import Tabs from './tabs';
import type { TabItem } from './tabs';
import { DEFAULT_STATUS_TAB, STATUS_TABS } from './status-tabs.ts';

/*
 * The status row for a stage, with a count on each tab. `keys` limits the tabs a stage offers.
 * `extra` adds the stage's own tabs after the statuses.
 */
interface StatusTabsProps {
  active?: string;
  onSelect: (key: string) => void;
  count: (key: string) => number;
  keys?: string[];
  extra?: { key: string; label: string }[];
}

export default function StatusTabs({ active, onSelect, count, keys, extra = [] }: StatusTabsProps) {
  const items: TabItem[] = [
    ...STATUS_TABS.filter((t) => !keys || keys.includes(t.key)).map((t) => ({ id: t.key, label: t.label, count: count(t.key) })),
    ...extra.map((t) => ({ id: t.key, label: t.label, count: count(t.key) })),
  ];
  return <Tabs sub items={items} active={active ?? DEFAULT_STATUS_TAB} onSelect={onSelect} />;
}
