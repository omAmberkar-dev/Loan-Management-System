import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { STATUS_TONE } from '../../services/customerWorkflow.ts';
import type { CustomerView, MasterData } from '../../types/customer.ts';
import Badge from '../Badge';
import { PAGE_SIZES } from './register-columns.ts';
import type { RegisterColumn } from './register-columns.ts';

export interface RegisterSort {
  key: string | null;
  dir: 'asc' | 'desc';
}

interface CustomerRegisterTableProps {
  columns: RegisterColumn[];
  rows: CustomerView[];
  total: number;
  md: MasterData;
  sort: RegisterSort;
  onSort: (key: string) => void;
  selectedNo: string | null;
  onSelect: (customerNo: string | null) => void;
  onOpen: (row: CustomerView) => void;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

function pageWindow(page: number, pages: number): number[] {
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  return Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
}

/* The register grid: sortable headers, one selected row, double-click to open, paging underneath. */
export default function CustomerRegisterTable({
  columns, rows, total, md, sort, onSort, selectedNo, onSelect, onOpen, page, pageSize, onPage, onPageSize,
}: CustomerRegisterTableProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <>
      <div className="overflow-x-auto rounded-md border border-line">
        <table className="w-full min-w-[56rem] border-collapse text-left text-md">
          <thead className="bg-surface-head">
            <tr>
              <th className="w-9 px-3 py-2" aria-label="Select" />
              {columns.map((c) => (
                <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="whitespace-nowrap px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  <button type="button" onClick={() => onSort(c.key)} className="inline-flex items-center gap-1 hover:text-primary">
                    {c.label}
                    {sort.key === c.key && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-3 py-10 text-center text-ink-secondary">
                  No customers to show. Change the filters, or use Create Customer to add one.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const selected = r.customerNo === selectedNo;
              return (
                <tr
                  key={r.customerNo}
                  onClick={() => onSelect(selected ? null : r.customerNo)}
                  onDoubleClick={() => onOpen(r)}
                  className={['cursor-pointer border-t border-divider', selected ? 'bg-primary-soft' : 'hover:bg-surface-hover'].join(' ')}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onSelect(selected ? null : r.customerNo)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Select ${r.customerNo}`}
                      className="size-4 accent-primary"
                    />
                  </td>
                  {columns.map((c) => (
                    <td key={c.key} className="max-w-[16rem] truncate px-3 py-2 text-ink">
                      {c.key === 'customerNo' ? (
                        <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(r); }} className="font-semibold text-primary hover:underline">
                          {r.customerNo}
                        </button>
                      ) : c.key === 'wfStatus' ? (
                        <Badge tone={STATUS_TONE[r.wfStatus]}>{c.value(r, md)}</Badge>
                      ) : (
                        c.value(r, md)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-secondary">
        <span>Showing {from}–{to} of {total} records</span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className="grid size-8 place-items-center rounded-sm border border-line-strong disabled:opacity-40">
            <ChevronLeft size={15} />
          </button>
          {pageWindow(page, pages).map((p) => (
            <button key={p} type="button" aria-current={p === page ? 'page' : undefined} onClick={() => onPage(p)} className={['grid size-8 place-items-center rounded-sm border text-sm', p === page ? 'border-primary bg-primary text-white' : 'border-line-strong text-ink'].join(' ')}>
              {p}
            </button>
          ))}
          <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className="grid size-8 place-items-center rounded-sm border border-line-strong disabled:opacity-40">
            <ChevronRight size={15} />
          </button>
        </div>
        <label className="flex items-center gap-2">
          Rows
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="h-8 rounded-sm border border-line-strong bg-surface px-2 text-ink">
            {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      </div>
    </>
  );
}
