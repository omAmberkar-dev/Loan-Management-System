import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Search } from 'lucide-react';
import PageHeader from '../PageHeader';
import DataTable from '../Table';
import type { TableColumn } from '../Table';
import Tabs from '../Tabs';
import KpiCards from '../KpiCards';
import type { Kpi } from '../KpiCards';
import Button from '../Button';
import Combobox from '../Combobox';
import DateInput from '../Fields/DateInput';
import { Field } from '../Fields/Field';

/*
 * The layout every list screen uses, as the Loans Against Securities screens: the page header, a row of KPI cards,
 * an optional Selection Criteria panel, then one bordered section holding the tabs and the screen's action on one row
 * above the table (search and filters at the left of its toolbar, record count, layout and export at the right).
 * Pass `rows` once a SAP-backed service exists; until then the table shows its empty state and the KPIs show dashes.
 * A screen file only describes its columns and wording, so all list screens look and behave the same.
 */
export interface ListTab {
  id: string;
  label: string;
}

/* One field of the Selection Criteria panel. The list of choices comes from SAP once the screen is connected. */
export interface Criterion {
  label: string;
  kind: 'select' | 'date';
}

interface ListScreenProps<Row> {
  icon: LucideIcon;
  breadcrumb: string[];
  title: string;
  description: string;
  columns: TableColumn<Row>[];
  rows?: Row[];
  rowKey: string;
  /* The screen's main action (for example New receipt), at the right of the tabs row. */
  actions?: ReactNode;
  kpis?: Kpi[];
  tabs?: ListTab[];
  /* Which rows a tab shows. Without it every tab shows every row. */
  tabFilter?: (row: Row, tabId: string) => boolean;
  criteria?: Criterion[];
  searchLabel?: string;
  loading?: boolean;
  emptyTitle?: string;
  emptyText?: string;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function ListScreen<Row>({
  icon,
  breadcrumb,
  title,
  description,
  columns,
  rows = [],
  rowKey,
  actions,
  kpis,
  tabs,
  tabFilter,
  criteria,
  searchLabel,
  loading = false,
  emptyTitle = 'No records yet',
  emptyText = 'Records will be listed here once this screen is connected to SAP.',
}: ListScreenProps<Row>) {
  const [tab, setTab] = useState(tabs?.[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!tabs || !tabFilter || tabFilter(r, tab)) &&
          (!q || Object.values(r as Record<string, unknown>).join(' ').toLowerCase().includes(q)),
      ),
    [rows, tabs, tabFilter, tab, q],
  );
  const label = searchLabel ?? `Search ${title.toLowerCase()}…`;

  return (
    <>
      <PageHeader icon={icon} breadcrumb={breadcrumb} title={title} description={description} />

      <div className="flex flex-col gap-4">
        {kpis && kpis.length > 0 && <KpiCards items={kpis} />}

        {criteria && criteria.length > 0 && (
          <section className="rounded-lg border border-line bg-surface px-4 py-3">
            <h2 className="mb-3 text-md font-medium text-ink">Selection criteria</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {criteria.map((c) => (
                <Field key={c.label} label={c.label} htmlFor={`crit-${slug(c.label)}`}>
                  {c.kind === 'date' ? (
                    <DateInput id={`crit-${slug(c.label)}`} value="" onChange={() => {}} />
                  ) : (
                    <Combobox dense id={`crit-${slug(c.label)}`} value="" onChange={() => {}} options={[]} placeholder={`All`} />
                  )}
                </Field>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" disabled title="Available once this screen is connected to SAP">Apply</Button>
              <Button size="sm" variant="secondary" disabled title="Available once this screen is connected to SAP">Reset</Button>
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-lg border border-line bg-surface">
          {(tabs || actions) && (
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 pt-1">
              {tabs && <div className="min-w-0 flex-1"><Tabs items={tabs} active={tab} onSelect={setTab} /></div>}
              {actions && <div className="ml-auto flex flex-wrap items-center gap-2 py-2">{actions}</div>}
            </div>
          )}
          <DataTable<Row>
            columns={columns}
            rows={visible}
            rowKey={rowKey}
            loading={loading}
            searchable={false}
            rowsInput
            showCount
            exportName={`${slug(title)}.csv`}
            leading={
              <label className="relative w-[300px]">
                <span className="sr-only">{label}</span>
                <Search size={14} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
                <input
                  type="search"
                  placeholder={label}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-7 w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-disabled"
                />
              </label>
            }
            emptyTitle={emptyTitle}
            emptyText={emptyText}
          />
        </section>
      </div>
    </>
  );
}
