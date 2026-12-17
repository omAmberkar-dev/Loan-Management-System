import { Fragment, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronLeft, ChevronRight, Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Button from '../Button';
import ChangeLayoutDialog from './layout-dialog';
import { baseLayout, divisorOf, UNITS } from './layout.ts';
import type { LayoutState, SavedLayout, SortRule, Unit } from './layout.ts';
import EmptyState from '../EmptyState';
import { downloadCsv, toCsv } from '../../utils/csv.ts';

/*
 * DataTable: the list every screen is built on. Search, click-to-sort headers, paging, an empty state.
 * It shows the rows it is given; filtering and sorting here are only for what is already loaded.
 *
 * columns: [{ key, label, numeric?, value?(row), render?(row) }]
 *   value  the text used to search and sort (defaults to row[key])
 *   render what the cell shows (defaults to the value)
 * rows:    the list; `rowKey` names the field that is unique per row.
 *
 * Layouts (LAS style): the Layout box picks a saved layout, its pencil and Add layout open Change Layout
 * (columns, headings, sort order, subtotals, display), and Set as standard makes the current layout the one the
 * table opens with. Layouts are kept while the page is open only. They are not stored anywhere yet: saving them
 * needs an SAP table, per the data-store rule.
 */
export interface TableColumn<Row> {
  key: string;
  label: string;
  numeric?: boolean;
  value?: (row: Row) => unknown;
  render?: (row: Row) => ReactNode;
  /* A column that cannot be hidden in Change Layout (for example the row actions). */
  required?: boolean;
}

const amountText = (n: number, u: Unit) =>
  (n / divisorOf(u)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface GroupNode<Row> {
  key: string;
  label: string;
  depth: number;
  rows: Row[];
  children: GroupNode<Row>[];
}

function buildGroups<Row>(rows: Row[], keys: string[], cols: TableColumn<Row>[], depth = 0, path = ''): GroupNode<Row>[] {
  if (depth >= keys.length) return [];
  const col = cols.find((c) => c.key === keys[depth]);
  if (!col) return [];
  const map = new Map<string, Row[]>();
  for (const row of rows) {
    const value = String(valueOf(row, col) ?? '');
    if (!map.has(value)) map.set(value, []);
    map.get(value)!.push(row);
  }
  return [...map].map(([value, recs]) => {
    const key = `${path}\u0001${value}`;
    return { key, label: value, depth, rows: recs, children: buildGroups(recs, keys, cols, depth + 1, key) };
  });
}

interface DataTableProps<Row> {
  columns: TableColumn<Row>[];
  rows: Row[];
  rowKey?: string;
  pageSize?: number;
  searchable?: boolean;
  loading?: boolean;
  emptyTitle?: string;
  emptyText?: string;
  toolbar?: ReactNode;
  /* Totals row under the body, keyed by column key. Pass the first column's key with 'Totals' as its label. */
  totals?: Partial<Record<string, ReactNode>>;
  /* Shows a "Rows" box so the person can change how many rows a page holds (1 to 500). */
  rowsInput?: boolean;
  /* Shows the record count, e.g. "86 Records", beside the search. */
  showCount?: boolean;
  /* Adds a download button that saves the filtered, sorted rows as a CSV named exportName. */
  exportName?: string;
  /* Shown at the left of the toolbar, before the record count (LAS puts search there). */
  leading?: ReactNode;
  /* Shows the Layout box, the column chooser and Set as standard. On by default. */
  layoutPicker?: boolean;
  /* Lets the person group rows under subtotals (up to three levels) and pick the amount unit. On by default. */
  grouping?: boolean;
}

const compare = (a: unknown, b: unknown): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true });

function valueOf<Row>(row: Row, column: TableColumn<Row>): unknown {
  return column.value ? column.value(row) : (row as Record<string, unknown>)[column.key];
}

const STANDARD = 'Standard';

export default function DataTable<Row>({
  columns,
  rows,
  rowKey = 'id',
  pageSize = 10,
  searchable = true,
  loading = false,
  emptyTitle = 'Nothing to show',
  emptyText,
  toolbar,
  totals,
  rowsInput = false,
  showCount = false,
  exportName,
  layoutPicker = true,
  grouping = true,
  leading,
}: DataTableProps<Row>) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(pageSize);

  // Layout state: what the table shows now, the saved layouts and the standard (null = every column as given).
  const allKeys = useMemo(() => columns.map((c) => c.key), [columns]);
  const [layout, setLayout] = useState<LayoutState>(() => baseLayout(columns.map((c) => c.key)));
  const [standard, setStandard] = useState<LayoutState | null>(null);
  const [saved, setSaved] = useState<SavedLayout[]>([]);
  const [selected, setSelected] = useState(STANDARD);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const { groupBy, unit } = layout;

  const labelOf = (c: TableColumn<Row>) => layout.headers[c.key]?.trim() || c.label;
  const shown = useMemo(() => {
    const picked = layout.columns.map((k) => columns.find((c) => c.key === k)).filter((c): c is TableColumn<Row> => !!c);
    return picked.length ? picked : columns;
  }, [columns, layout.columns]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => columns.some((c) => String(valueOf(row, c) ?? '').toLowerCase().includes(needle)));
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    const rules = layout.sort
      .map((r) => ({ col: columns.find((c) => c.key === r.key), desc: r.desc }))
      .filter((r): r is { col: TableColumn<Row>; desc: boolean } => !!r.col);
    if (!rules.length) return filtered;
    return [...filtered].sort((a, b) => {
      for (const r of rules) {
        const d = compare(valueOf(a, r.col), valueOf(b, r.col));
        if (d) return r.desc ? -d : d;
      }
      return 0;
    });
  }, [filtered, columns, layout.sort]);

  const grouped = grouping && groupBy.length > 0;
  const groups = useMemo(() => (grouped ? buildGroups(sorted, groupBy, columns) : []), [grouped, sorted, groupBy, columns]);
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages - 1);
  const first = current * size;
  const visible = grouped ? sorted : sorted.slice(first, first + size);

  // Numeric columns without their own render are shown in the chosen unit.
  const cellText = (c: TableColumn<Row>, row: Row): ReactNode => {
    if (c.render) return c.render(row);
    const raw = valueOf(row, c);
    const n = Number(String(raw ?? '').replace(/,/g, ''));
    if (c.numeric && unit !== 'actual' && raw !== '' && raw != null && Number.isFinite(n)) return amountText(n, unit);
    return raw as ReactNode;
  };
  const sumOf = (c: TableColumn<Row>, recs: Row[]) =>
    recs.reduce((total, row) => total + (Number(String(valueOf(row, c) ?? '').replace(/,/g, '')) || 0), 0);
  const toggleGroup = (key: string) =>
    setCollapsedGroups((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Click cycles a column: ascending, descending, unsorted. It replaces any longer sort order from Change Layout.
  function toggleSort(key: string) {
    setPage(0);
    setLayout((l) => {
      const only: SortRule | null = l.sort.length === 1 && l.sort[0].key === key ? l.sort[0] : null;
      if (!only) return { ...l, sort: [{ key, desc: false }] };
      return { ...l, sort: only.desc ? [] : [{ key, desc: true }] };
    });
  }

  // Exports what the person sees: the rows after search and sort, and the columns on screen.
  function exportCsv() {
    const text = toCsv(shown.map((c) => labelOf(c)), sorted.map((row) => shown.map((c) => valueOf(row, c) as unknown)));
    downloadCsv(exportName || 'export.csv', text);
  }

  function applyLayout(next: LayoutState) {
    setLayout(next);
    setPage(0);
    setCollapsedGroups(new Set());
  }

  function chooseLayout(name: string) {
    setSelected(name);
    applyLayout(name === STANDARD ? (standard ?? baseLayout(allKeys)) : (saved.find((x) => x.name === name)?.layout ?? baseLayout(allKeys)));
  }

  // Returns an error for the dialog to show, or '' once saved.
  function saveLayout(rawName: string, next: LayoutState): string {
    const name = rawName.trim();
    if (!name) return 'Enter a layout name.';
    if (name.toLowerCase() === STANDARD.toLowerCase()) return 'Choose a name other than Standard.';
    setSaved((list) => [...list.filter((x) => x.name !== name), { name, layout: next }]);
    setSelected(name);
    applyLayout(next);
    return '';
  }

  function deleteLayout(name: string) {
    setSaved((list) => list.filter((x) => x.name !== name));
    if (selected === name) chooseLayout(STANDARD);
  }

  function setAsStandard() {
    setStandard(layout);
    setSelected(STANDARD);
  }

  const sortIcon = (key: string) => {
    const rule = layout.sort.find((r) => r.key === key);
    if (!rule) return <ArrowUpDown size={12} aria-hidden="true" className="opacity-40" />;
    return rule.desc ? <ArrowDown size={12} aria-hidden="true" className="text-primary" /> : <ArrowUp size={12} aria-hidden="true" className="text-primary" />;
  };
  const pad = layout.density === 'comfortable' ? 'py-3' : 'py-1.5';

  // One group: its heading, then its rows or child groups, then its subtotal line.
  function renderGroup(nodes: GroupNode<Row>[], depth: number): ReactNode {
    return nodes.map((node) => {
      const open = !collapsedGroups.has(node.key);
      return (
        <Fragment key={node.key}>
          <tr className="bg-surface-subtle text-sm font-medium text-ink">
            <td colSpan={shown.length} className="px-4 py-1.5" style={{ paddingLeft: 16 + node.depth * 16 }}>
              <button type="button" aria-expanded={open} onClick={() => toggleGroup(node.key)} className="inline-flex items-center gap-1 hover:text-primary">
                {open ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                {labelOf(columns.find((c) => c.key === groupBy[depth])!)}: {node.label || 'Not specified'}
                <span className="text-ink-secondary">({node.rows.length})</span>
              </button>
            </td>
          </tr>
          {open && (node.children.length ? renderGroup(node.children, depth + 1) : layout.subtotalsOnly ? null : node.rows.map((row) => (
            <tr key={String((row as Record<string, unknown>)[rowKey])} className="group border-b border-divider">
              {shown.map((c) => (
                <td key={c.key} className={[`px-3 ${pad} text-ink group-hover:bg-surface-hover`, c.numeric ? 'text-right tabular-nums' : ''].join(' ')}>
                  {cellText(c, row)}
                </td>
              ))}
            </tr>
          )))}
          <tr className="border-b border-line text-ink">
            {shown.map((c, i) => (
              <td key={c.key} className={['px-4 py-1.5 font-semibold', c.numeric ? 'text-right tabular-nums' : ''].join(' ')}>
                {c.numeric ? amountText(sumOf(c, node.rows), unit) : i === 0 ? `${node.label || 'Not specified'} subtotal` : ''}
              </td>
            ))}
          </tr>
        </Fragment>
      );
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      {(searchable || leading || toolbar || showCount || exportName || layoutPicker) && (
        <div className="flex flex-wrap items-center gap-3 border-y border-divider bg-surface-subtle px-6 py-2">
          {searchable && (
            <label className="relative w-full sm:w-[300px]">
              <span className="sr-only">Search the table</span>
              <Search size={14} aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
                placeholder="Search"
                className="h-7 w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-disabled"
              />
            </label>
          )}
          {leading}
          {showCount && (
            <span className="whitespace-nowrap rounded-xs bg-primary-soft px-2 py-[3px] text-xs font-semibold text-primary tabular-nums">
              {rows.length} {rows.length === 1 ? 'Record' : 'Records'}
            </span>
          )}
          {(toolbar || exportName || layoutPicker) && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {toolbar}
              {layoutPicker && (
                <>
                  <span className="text-sm text-ink-secondary">Layout</span>
                  <div className="relative">
                    <button
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={pickerOpen}
                      onClick={() => setPickerOpen((o) => !o)}
                      className="inline-flex h-7 min-w-[9rem] text-sm items-center justify-between gap-2 rounded-sm border border-line-strong bg-surface px-2 text-sm text-ink"
                    >
                      {selected}
                      <ChevronDown size={14} aria-hidden="true" />
                    </button>
                    {pickerOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setPickerOpen(false)} aria-hidden="true" />
                        <ul role="listbox" aria-label="Layouts" className="absolute right-0 z-20 mt-1 w-56 rounded-md border border-line bg-surface py-1 text-sm shadow-dialog">
                          {[STANDARD, ...saved.map((x) => x.name)].map((name) => (
                            <li key={name} role="option" aria-selected={selected === name} className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-surface-hover">
                              <button type="button" className="flex-1 truncate text-left text-ink" onClick={() => { chooseLayout(name); setPickerOpen(false); }}>
                                {name}
                              </button>
                              <button
                                type="button"
                                aria-label={`Edit layout ${name}`}
                                className="text-primary"
                                onClick={() => { chooseLayout(name); setPickerOpen(false); setDialogOpen(true); }}
                              >
                                <Pencil size={13} aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                          <li className="mt-1 border-t border-divider">
                            <button
                              type="button"
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-primary hover:bg-surface-hover"
                              onClick={() => { setPickerOpen(false); setDialogOpen(true); }}
                            >
                              <Plus size={14} aria-hidden="true" /> Add layout
                            </button>
                          </li>
                        </ul>
                      </>
                    )}
                  </div>
                  <div className="relative">
                    <Button variant="secondary" size="sm" onClick={setAsStandard}>Set as standard</Button>
                  </div>
                </>
              )}
              {selected !== STANDARD && (
                <Button variant="secondary" size="sm" aria-label="Delete layout" title="Delete layout" onClick={() => deleteLayout(selected)}>
                  <Trash2 size={14} aria-hidden="true" />
                </Button>
              )}
              {unit !== 'actual' && <span className="text-sm text-ink-secondary">Amounts in {UNITS.find((u) => u.id === unit)?.label.toLowerCase()}</span>}
              {exportName && (
                <Button variant="secondary" size="sm" aria-label="Export to CSV" title="Export to CSV" onClick={exportCsv}>
                  <Download size={14} aria-hidden="true" />
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="overflow-auto max-h-[min(640px,70vh)]">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-[2]">
            <tr className="bg-surface-head text-left text-xs font-bold tracking-[0.02em] text-ink">
              {shown.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={layout.sort[0]?.key === c.key ? (layout.sort[0].desc ? 'descending' : 'ascending') : undefined}
                  className={['whitespace-nowrap border-b border-line px-3 py-[7px]', c.numeric ? 'text-right' : ''].join(' ')}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(c.key)}
                    className={['inline-flex items-center gap-1 hover:text-ink', c.numeric ? 'flex-row-reverse' : ''].join(' ')}
                  >
                    {labelOf(c)}
                    {sortIcon(c.key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={shown.length} className="px-4 py-10 text-center text-sm text-ink-secondary">
                  Loading…
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={shown.length}>
                  <EmptyState title={query ? 'No matches' : emptyTitle}>
                    {query ? 'Try a different search.' : emptyText}
                  </EmptyState>
                </td>
              </tr>
            ) : grouped ? (
              renderGroup(groups, 0)
            ) : (
              visible.map((row) => (
                <tr
                  key={String((row as Record<string, unknown>)[rowKey])}
                  className="group border-b border-divider last:border-b-0"
                >
                  {shown.map((c) => (
                    <td key={c.key} className={[`px-3 ${pad} text-ink group-hover:bg-surface-hover`, c.numeric ? 'text-right tabular-nums' : '', c === shown[0] ? 'group-hover:shadow-[inset_3px_0_0_var(--color-primary)]' : ''].join(' ')}>
                      {cellText(c, row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
          {totals && (
            <tfoot>
              <tr className="border-t border-line bg-surface-head font-bold text-ink">
                {shown.map((c) => (
                  <td key={c.key} className={['px-3 py-1.5', c.numeric ? 'text-right tabular-nums' : ''].join(' ')}>
                    {totals[c.key] ?? ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider bg-surface-subtle px-6 py-3 text-sm text-ink-secondary">
        <span>
          {sorted.length === 0
            ? ''
            : grouped
              ? `${sorted.length} rows in ${groups.length} ${groups.length === 1 ? 'group' : 'groups'}`
              : `Showing ${first + 1}–${first + visible.length} of ${sorted.length}`}
        </span>
        <div className="flex items-center gap-3">
          {rowsInput && (
            <label className="flex items-center gap-2">
              Rows
              <input
                type="number"
                min={1}
                max={500}
                value={size}
                aria-label="Rows per page"
                onChange={(event) => {
                  const n = Math.floor(Number(event.target.value));
                  if (n >= 1 && n <= 500) {
                    setSize(n);
                    setPage(0);
                  }
                }}
                className="h-7 w-16 rounded-sm border border-line-strong bg-surface px-2 text-sm text-ink tabular-nums"
              />
            </label>
          )}
          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous page"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </Button>
            <span className="px-2 tabular-nums">
              {current + 1} / {pages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next page"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
      {dialogOpen && (
        <ChangeLayoutDialog
          columns={columns}
          layout={layout}
          standard={standard ?? baseLayout(allKeys)}
          grouping={grouping}
          nameHint={selected === STANDARD ? '' : selected}
          onApply={applyLayout}
          onSave={saveLayout}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </div>
  );
}
