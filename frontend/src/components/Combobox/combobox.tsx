import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import type { MasterItem } from '../../types/customer.ts';
import { controlClass } from '../Fields/controlClass.ts';

/*
 * A drop-down with a search box at its top, as the LAS forms have. Each option reads "code – text"; the
 * selected one has a tick. The value is the option's code. Closes on a pick, on Escape and on a click outside.
 */
interface ComboboxProps {
  id?: string;
  value: string;
  onChange: (code: string) => void;
  options: MasterItem[];
  placeholder?: string;
  error?: string | boolean;
  /* A shorter control (28px), for dense forms. */
  dense?: boolean;
  /* Told each time the person types in the search box, so the list can be searched on the server. */
  onSearch?: (query: string) => void;
}

export default function Combobox({ id, value, onChange, options, placeholder = 'Select', error, dense = false, onSearch }: ComboboxProps) {
  const base = dense ? controlClass.replace('h-[var(--spacing-control)]', 'h-7') : controlClass;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  /* Opens upward when there is not room below for the list. */
  const [up, setUp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.code === value);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.code} ${o.desc}`.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  /* When the list opens, the screen (or the pop-up's body) scrolls so the whole list is in view. */
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, up]);

  const pick = (code: string) => { onChange(code); setOpen(false); setQuery(''); };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!open && ref.current) {
            const r = ref.current.getBoundingClientRect();
            const need = 240; // search box and five rows
            setUp(window.innerHeight - r.bottom < need && r.top > need);
          }
          setOpen((o) => !o);
        }}
        className={[base, error ? 'border-error' : 'border-line-strong', 'flex w-full items-center justify-between text-left'].join(' ')}
      >
        <span className={`truncate ${selected ? '' : 'text-ink-disabled'}`}>{selected ? (selected.code === selected.desc ? selected.desc : `${selected.code} – ${selected.desc}`) : placeholder}</span>
        <ChevronDown size={14} className="shrink-0 text-ink-secondary" aria-hidden="true" />
      </button>

      {open && (
        <div ref={panel} className={['absolute left-0 z-20 w-max min-w-full max-w-[22rem] overflow-hidden rounded-md border border-line bg-surface shadow-dialog', up ? 'bottom-full mb-1' : 'top-full mt-1'].join(' ')}>
          <label className="flex items-center gap-2 border-b border-divider px-2.5 py-2">
            <Search size={14} className="shrink-0 text-ink-tertiary" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(e) => { setQuery(e.target.value); onSearch?.(e.target.value); }}
              placeholder="Type to search…"
              aria-label="Search options"
              className="w-full bg-transparent text-md text-ink outline-none placeholder:text-ink-disabled"
            />
          </label>
          {/* A fixed length: five rows of 32px show, the rest scroll. */}
          <ul role="listbox" className="max-h-40 overflow-y-auto py-1">
            {shown.length === 0 && <li className="px-3 py-2 text-md text-ink-tertiary">No match</li>}
            {shown.map((o) => (
              <li key={o.code} role="option" aria-selected={o.code === value}>
                <button
                  type="button"
                  onClick={() => pick(o.code)}
                  className={[
                    'flex h-8 w-full items-center justify-between gap-2 px-3 text-left text-md',
                    o.code === value ? 'bg-primary-soft font-semibold text-primary' : 'text-ink hover:bg-surface-hover',
                  ].join(' ')}
                >
                  <span className="whitespace-nowrap" title={`${o.code} – ${o.desc}`}>{o.code} – {o.desc}</span>
                  {o.code === value && <Check size={14} className="shrink-0" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
