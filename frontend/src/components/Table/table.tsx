import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import Button from '../Button';
import EmptyState from '../EmptyState';

/*
 * DataTable: the list every screen is built on. Search, click-to-sort headers, paging, an empty state.
 * It shows the rows it is given; filtering and sorting here are only for what is already loaded.
 *
 * columns: [{ key, label, numeric?, value?(row), render?(row) }]
 *   value  the text used to search and sort (defaults to row[key])
 *   render what the cell shows (defaults to the value)
 * rows:    the list; `rowKey` names the field that is unique per row.
 */
export interface TableColumn<Row> {
  key: string;
  label: string;
  numeric?: boolean;
  value?: (row: Row) => unknown;
  render?: (row: Row) => ReactNode;
}

interface SortState {
  key: string | null;
  dir: 'asc' | 'desc';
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
}

const compare = (a: unknown, b: unknown): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true });

function valueOf<Row>(row: Row, column: TableColumn<Row>): unknown {
  return column.value ? column.value(row) : (row as Record<string, unknown>)[column.key];
}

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
}: DataTableProps<Row>) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortState>({ key: null, dir: 'asc' });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => columns.some((c) => String(valueOf(row, c) ?? '').toLowerCase().includes(needle)));
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.key === sort.key);
    if (!column) return filtered;
    const ordered = [...filtered].sort((a, b) => compare(valueOf(a, column), valueOf(b, column)));
    return sort.dir === 'desc' ? ordered.reverse() : ordered;
  }, [filtered, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages - 1);
  const first = current * pageSize;
  const visible = sorted.slice(first, first + pageSize);

  // Click cycles a column: ascending, descending, unsorted.
  function toggleSort(key: string) {
    setPage(0);
    setSort((s): SortState => {
      if (s.key !== key) return { key, dir: 'asc' };
      return s.dir === 'asc' ? { key, dir: 'desc' } : { key: null, dir: 'asc' };
    });
  }

  const sortIcon = (key: string) => {
    if (sort.key !== key) return <ArrowUpDown size={12} aria-hidden="true" className="text-ink-disabled" />;
    return sort.dir === 'asc' ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />;
  };

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      {(searchable || toolbar) && (
        <div className="flex flex-wrap items-center gap-3 border-b border-divider px-4 py-3">
          {searchable && (
            <label className="relative flex-1 sm:max-w-xs">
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
                className="h-[var(--spacing-control)] w-full rounded-sm border border-line-strong bg-surface pl-8 pr-3 text-md text-ink placeholder:text-ink-disabled"
              />
            </label>
          )}
          {toolbar && <div className="ml-auto flex items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-md">
          <thead>
            <tr className="bg-surface-head text-left text-sm text-ink-secondary">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={['border-b border-line px-4 py-2 font-semibold', c.numeric ? 'text-right' : ''].join(' ')}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(c.key)}
                    className={['inline-flex items-center gap-1 hover:text-ink', c.numeric ? 'flex-row-reverse' : ''].join(' ')}
                  >
                    {c.label}
                    {sortIcon(c.key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-ink-secondary">
                  Loading…
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState title={query ? 'No matches' : emptyTitle}>
                    {query ? 'Try a different search.' : emptyText}
                  </EmptyState>
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr
                  key={String((row as Record<string, unknown>)[rowKey])}
                  className="border-b border-divider last:border-b-0 hover:bg-surface-hover"
                >
                  {columns.map((c) => (
                    <td key={c.key} className={['px-4 py-2 text-ink', c.numeric ? 'text-right tabular-nums' : ''].join(' ')}>
                      {c.render ? c.render(row) : (valueOf(row, c) as ReactNode)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-divider px-4 py-2 text-sm text-ink-secondary">
        <span>
          {sorted.length === 0
            ? '0 rows'
            : `Showing ${first + 1}–${first + visible.length} of ${sorted.length}`}
        </span>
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
  );
}
