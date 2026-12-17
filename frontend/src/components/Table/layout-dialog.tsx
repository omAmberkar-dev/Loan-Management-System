import { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import Button from '../Button';
import Modal from '../Modal';
import Tabs from '../Tabs';
import { MAX_SORT, MAX_SUBTOTALS, UNITS } from './layout.ts';
import type { Density, LayoutState, Unit } from './layout.ts';

/*
 * Change Layout, as in the Loans Against Securities table: one dialog with the tabs Displayed Columns, Headers,
 * Sort Order, Subtotals and Display. It edits a draft; Apply puts the draft on the table, Save Layout… also names it.
 */
export interface LayoutColumn {
  key: string;
  label: string;
  numeric?: boolean;
  required?: boolean;
}

interface Props {
  columns: LayoutColumn[];
  layout: LayoutState;
  standard: LayoutState;
  grouping: boolean;
  nameHint: string;
  onApply: (layout: LayoutState) => void;
  /* Returns an error to show, or '' once saved. */
  onSave: (name: string, layout: LayoutState) => string;
  onClose: () => void;
}

/* The small picture beside the title, as in the LAS pop-up: a framed chart with coloured bars. Decorative. */
function LayoutArt() {
  return (
    <svg viewBox="0 0 200 140" width="56" height="39" aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="128" rx="80" ry="8" className="fill-primary/10" />
      <rect x="30" y="18" width="140" height="98" rx="8" className="fill-surface stroke-line-strong" strokeWidth="2" />
      <rect x="42" y="30" width="44" height="6" rx="3" className="fill-primary/30" />
      <rect x="48" y="72" width="14" height="32" rx="2" className="fill-primary" />
      <rect x="72" y="60" width="14" height="44" rx="2" className="fill-success" />
      <rect x="96" y="78" width="14" height="26" rx="2" className="fill-warning" />
      <rect x="120" y="50" width="14" height="54" rx="2" className="fill-primary" />
      <rect x="144" y="66" width="14" height="38" rx="2" className="fill-ink-tertiary" />
      <path d="M50 64l24-14 24 16 24-26 24 12" fill="none" className="stroke-ink-secondary" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="170" cy="22" r="4" className="fill-error" />
    </svg>
  );
}

const box = 'overflow-hidden rounded-b-md border border-t-0 border-line';
const boxHead = 'rounded-t-md border border-line bg-surface-subtle px-2.5 py-[9px] text-xs font-semibold text-ink';
const row = 'flex min-h-[34px] items-center justify-between gap-1 border-b border-divider px-2 py-[3px] last:border-b-0';
const arrow = 'grid h-[25px] w-6 place-items-center rounded-sm text-ink-tertiary hover:bg-surface-hover hover:text-ink disabled:opacity-30';

const field = 'h-[var(--spacing-control-sm)] min-w-0 rounded-sm border border-line-strong bg-surface px-2 text-sm text-ink';
const TABS = ['Displayed Columns', 'Headers', 'Sort Order', 'Subtotals', 'Display'] as const;

export default function ChangeLayoutDialog({ columns, layout, standard, grouping, nameHint, onApply, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<LayoutState>(layout);
  const [tab, setTab] = useState<string>(TABS[0]);
  const [dragKey, setDragKey] = useState('');
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(nameHint);
  const [error, setError] = useState('');

  const patch = (p: Partial<LayoutState>) => setDraft((d) => ({ ...d, ...p }));
  const col = (key: string) => columns.find((c) => c.key === key);
  const labelOf = (key: string) => draft.headers[key]?.trim() || col(key)?.label || key;
  const tabs = TABS.filter((t) => grouping || t !== 'Subtotals').map((t) => ({ id: t, label: t }));

  const toggle = (key: string) => {
    if (col(key)?.required) return;
    if (draft.columns.includes(key)) {
      if (draft.columns.length > 1) patch({ columns: draft.columns.filter((k) => k !== key) });
    } else {
      patch({ columns: [...draft.columns, key] });
    }
  };
  const move = (key: string, to: number) => {
    const list = draft.columns.filter((k) => k !== key);
    list.splice(Math.max(0, Math.min(list.length, to)), 0, key);
    patch({ columns: list });
  };

  const sortable = columns.filter((c) => !c.required);
  const groupable = columns.filter((c) => !c.numeric && !c.required);
  const hidden = columns.filter((c) => !draft.columns.includes(c.key));

  return (
    <>
    <Modal
      open
      soft
      art={<LayoutArt />}
      title="Change Layout"
      subtitle="Choose columns, order, headings and display settings"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="mr-auto text-sm font-medium text-primary underline underline-offset-2" onClick={() => setDraft(standard)}>
            Reset to Standard
          </button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" onClick={() => setNaming(true)}>Save Layout…</Button>
          <Button onClick={() => { onApply(draft); onClose(); }}>Apply</Button>
        </>
      }
      subheader={<div className="shrink-0 px-3.5"><Tabs items={tabs} active={tab} onSelect={setTab} sub /></div>}
    >
      <div className="max-h-[60vh] min-h-[320px] overflow-y-auto text-xs">
        {tab === 'Displayed Columns' && (
          <>
            <p className="mb-3 mt-0 text-ink-secondary">Drag displayed columns to reorder, or use the arrows. Required workflow controls stay visible.</p>
            <div className="grid gap-3 md:grid-cols-2">
              <section className="min-w-0">
                <h3 className={boxHead}>Displayed Columns ({draft.columns.length})</h3>
                <ul aria-label="Displayed Columns" className={`${box} max-h-[320px] min-h-[190px] overflow-y-auto`}>
                  {draft.columns.map((key, i) => {
                    const c = col(key);
                    if (!c) return null;
                    return (
                      <li
                        key={key}
                        draggable
                        onDragStart={() => setDragKey(key)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); if (dragKey) move(dragKey, i); setDragKey(''); }}
                        className={`${row} cursor-grab`}
                      >
                        <label className="flex min-w-0 items-center gap-2 text-ink">
                          <input type="checkbox" className="size-3.5 shrink-0" checked disabled={c.required || draft.columns.length === 1} onChange={() => toggle(key)} />
                          <span className="[overflow-wrap:anywhere]">{labelOf(key)}</span>
                        </label>
                        <span className="flex shrink-0">
                          <button type="button" aria-label={`Move ${c.label} up`} disabled={i === 0} onClick={() => move(key, i - 1)} className={arrow}>
                            <ArrowUp size={13} aria-hidden="true" />
                          </button>
                          <button type="button" aria-label={`Move ${c.label} down`} disabled={i === draft.columns.length - 1} onClick={() => move(key, i + 1)} className={arrow}>
                            <ArrowDown size={13} aria-hidden="true" />
                          </button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section className="min-w-0">
                <h3 className={boxHead}>Column Set</h3>
                <ul aria-label="Column Set" className={`${box} max-h-[320px] min-h-[190px] overflow-y-auto`}>
                  {hidden.map((c) => (
                    <li key={c.key} className={row}>
                      <label className="flex items-center gap-2 text-ink">
                        <input type="checkbox" className="size-3.5 shrink-0" checked={false} onChange={() => toggle(c.key)} />
                        {c.label}
                      </label>
                    </li>
                  ))}
                  {hidden.length === 0 && <li className="px-2.5 py-2 text-ink-secondary">All columns are displayed.</li>}
                </ul>
                <button type="button" className="mt-1.5 text-xs font-medium text-primary underline underline-offset-2" onClick={() => patch({ columns: columns.map((c) => c.key) })}>
                  Show all columns
                </button>
              </section>
            </div>
          </>
        )}

        {tab === 'Headers' && (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-ink-secondary">Custom headings also appear in CSV exports.</p>
              <button type="button" className="text-sm font-medium text-primary underline underline-offset-2" onClick={() => patch({ headers: {} })}>Reset names</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {columns.map((c) => (
                <label key={c.key} className="flex flex-col gap-1 text-ink-secondary">
                  {c.label}
                  <input
                    aria-label={`Heading for ${c.label}`}
                    maxLength={60}
                    value={draft.headers[c.key] ?? c.label}
                    onChange={(e) => patch({ headers: { ...draft.headers, [c.key]: e.target.value } })}
                    className={`${field} h-[var(--spacing-control)] text-ink`}
                  />
                </label>
              ))}
            </div>
          </>
        )}

        {tab === 'Sort Order' && (
          <>
            <p className="mb-3 text-ink-secondary">Sort by up to {MAX_SORT} fields in priority order. Subtotal fields are grouped first.</p>
            <div className="space-y-2">
              {draft.sort.map((rule, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <span className="w-5 text-ink-secondary">{i + 1}.</span>
                  <select aria-label={`Sort field ${i + 1}`} value={rule.key} onChange={(e) => patch({ sort: draft.sort.map((r, j) => (j === i ? { ...r, key: e.target.value } : r)) })} className={`${field} w-48`}>
                    {sortable.filter((c) => c.key === rule.key || !draft.sort.some((r) => r.key === c.key)).map((c) => (
                      <option key={c.key} value={c.key}>{labelOf(c.key)}</option>
                    ))}
                  </select>
                  <select aria-label={`Sort direction ${i + 1}`} value={rule.desc ? 'desc' : 'asc'} onChange={(e) => patch({ sort: draft.sort.map((r, j) => (j === i ? { ...r, desc: e.target.value === 'desc' } : r)) })} className={`${field} w-36`}>
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                  <button type="button" aria-label={`Move sort ${i + 1} up`} disabled={i === 0} onClick={() => { const a = [...draft.sort]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; patch({ sort: a }); }} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover disabled:opacity-30">
                    <ArrowUp size={13} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label={`Remove sort ${i + 1}`} onClick={() => patch({ sort: draft.sort.filter((_, j) => j !== i) })} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover hover:text-error">
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              disabled={draft.sort.length >= MAX_SORT || !sortable.some((c) => !draft.sort.some((r) => r.key === c.key))}
              onClick={() => patch({ sort: [...draft.sort, { key: sortable.find((c) => !draft.sort.some((r) => r.key === c.key))!.key, desc: false }] })}
            >
              Add sort field
            </Button>
          </>
        )}

        {tab === 'Subtotals' && (
          <>
            <p className="mb-3 text-ink-secondary">Group by up to {MAX_SUBTOTALS} fields. Amount columns total automatically within each group and across all filtered records.</p>
            <div className="space-y-2">
              {draft.groupBy.map((key, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-5 text-ink-secondary">{i + 1}.</span>
                  <select aria-label={`Subtotal field ${i + 1}`} value={key} onChange={(e) => patch({ groupBy: draft.groupBy.map((k, j) => (j === i ? e.target.value : k)) })} className={`${field} w-56`}>
                    {groupable.filter((c) => c.key === key || !draft.groupBy.includes(c.key)).map((c) => (
                      <option key={c.key} value={c.key}>{labelOf(c.key)}</option>
                    ))}
                  </select>
                  <button type="button" aria-label={`Remove subtotal ${i + 1}`} onClick={() => patch({ groupBy: draft.groupBy.filter((_, j) => j !== i) })} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover hover:text-error">
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              disabled={draft.groupBy.length >= MAX_SUBTOTALS || !groupable.some((c) => !draft.groupBy.includes(c.key))}
              onClick={() => patch({ groupBy: [...draft.groupBy, groupable.find((c) => !draft.groupBy.includes(c.key))!.key] })}
            >
              Add subtotal field
            </Button>
          </>
        )}

        {tab === 'Display' && (
          <div className="flex max-w-sm flex-col gap-4">
            {columns.some((c) => c.numeric) && (
              <label className="flex flex-col gap-1 text-ink-secondary">
                Amount unit
                <select aria-label="Amount unit" value={draft.unit} onChange={(e) => patch({ unit: e.target.value as Unit })} className={`${field} h-[var(--spacing-control)] text-ink`}>
                  {UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-ink-secondary">
              Row spacing
              <select aria-label="Row spacing" value={draft.density} onChange={(e) => patch({ density: e.target.value as Density })} className={`${field} h-[var(--spacing-control)] text-ink`}>
                <option value="compact">Compact</option>
                <option value="comfortable">Comfortable</option>
              </select>
            </label>
            {grouping && (
              <label className="flex items-center gap-2 text-ink">
                <input type="checkbox" checked={draft.subtotalsOnly} onChange={(e) => patch({ subtotalsOnly: e.target.checked })} />
                Show subtotal lines only (hide detail rows)
              </label>
            )}
          </div>
        )}
      </div>

    </Modal>
    <Modal
        open={naming}
        title="Save Layout"
        subtitle="Save this view for this table"
        onClose={() => setNaming(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setNaming(false)}>Cancel</Button>
            <Button
              disabled={!name.trim()}
              onClick={() => {
                const problem = onSave(name, draft);
                setError(problem);
                if (!problem) onClose();
              }}
            >
              Save Layout
            </Button>
          </>
        }
      >
        <label className="flex flex-col gap-1 text-sm text-ink-secondary">
          Layout name
          <input aria-label="Layout name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className={`${field} h-[var(--spacing-control)] text-ink`} />
        </label>
        <p className="mt-2 text-xs text-ink-secondary">Saved layouts last until the page is reloaded.</p>
        {error && <p role="alert" className="mt-2 text-xs text-error">{error}</p>}
      </Modal>
    </>
  );
}
