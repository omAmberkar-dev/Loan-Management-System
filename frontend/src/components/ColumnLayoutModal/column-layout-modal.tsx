import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import Button from '../Button';
import { COLUMNS, DEFAULT_ORDER } from '../CustomerRegisterTable/register-columns.ts';
import Modal from '../Modal';

interface ColumnLayoutModalProps {
  open: boolean;
  order: string[];
  onSave: (order: string[]) => void;
  onClose: () => void;
}

/* "Layout": reorder the register's columns. Customer No always stays first. */
export default function ColumnLayoutModal({ open, order, onSave, onClose }: ColumnLayoutModalProps) {
  const [draft, setDraft] = useState<string[]>(order);
  const label = (k: string) => COLUMNS.find((c) => c.key === k)?.label ?? k;
  const move = (i: number, d: number) =>
    setDraft((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <Modal
      open={open}
      title="Layout"
      subtitle="Column order. Use the arrows, then Save. Customer No always stays first."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={() => setDraft(DEFAULT_ORDER)}>Reset to Default</Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(draft)}>Save</Button>
        </>
      }
    >
      <ul className="divide-y divide-divider rounded-md border border-line">
        <li className="px-3 py-2 text-sm text-ink-secondary">Customer No (fixed)</li>
        {draft.map((k, i) => (
          <li key={k} className="flex items-center justify-between px-3 py-1.5 text-md text-ink">
            {label(k)}
            <span className="flex gap-1">
              <button type="button" aria-label={`Move ${label(k)} up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover disabled:opacity-30">
                <ArrowUp size={15} />
              </button>
              <button type="button" aria-label={`Move ${label(k)} down`} disabled={i === draft.length - 1} onClick={() => move(i, 1)} className="grid size-7 place-items-center rounded-sm text-ink-secondary hover:bg-surface-hover disabled:opacity-30">
                <ArrowDown size={15} />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
