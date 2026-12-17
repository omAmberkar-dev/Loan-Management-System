import { useState } from 'react';
import Button from '../Button';
import Combobox from '../Combobox';
import Section from '../Section';
import { TextInput } from '../Fields/Field';
import AmountInput from '../Fields/AmountInput';
import DateInput from '../Fields/DateInput';
import type { MasterItem } from '../../types';
import { newFeeRow } from './fees.ts';
import type { FeeRow } from './fees.ts';

/* The Fees and charges tab: rows marked by their tick box, with + Row, Delete marked, Mark all and Demark all. */
export default function FeesTable({ rows, onChange, principal, flowTypes }: { rows: FeeRow[]; onChange: (r: FeeRow[]) => void; principal: number; flowTypes: MasterItem[] }) {
  const [marked, setMarked] = useState<number[]>([]);
  /* A percentage fee is its rate of the principal (rounded to the paisa); a flat fee's rate is worked out from its amount. */
  const amountOf = (r: FeeRow) => (r.basis === 'percent' ? Math.round(principal * (Number(r.rate) || 0)) / 100 : Number(r.amount) || 0);
  const rateOf = (r: FeeRow) => (r.basis === 'percent' ? r.rate : principal > 0 && Number(r.amount) > 0 ? String(Math.round(((Number(r.amount) * 100) / principal) * 10000) / 10000) : '');
  const total = rows.reduce((sum, r) => sum + amountOf(r), 0);
  const patch = (key: number, p: Partial<FeeRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const toggle = (key: number) => setMarked((m) => (m.includes(key) ? m.filter((k) => k !== key) : [...m, key]));
  return (
    <Section title="Fees and charges">
      <div className="rounded-lg border border-line">
        <table className="w-full text-md">
          <thead className="bg-surface-subtle text-left text-xs text-ink-secondary">
            <tr>
              <th className="w-8 px-2 py-2" />
              <th className="px-2 py-2 font-medium">Flow type</th>
              <th className="px-2 py-2 font-medium">Basis</th>
              <th className="px-2 py-2 text-right font-medium">Rate (%)</th>
              <th className="px-2 py-2 text-right font-medium">Amount (₹)</th>
              <th className="px-2 py-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <td className="px-2 py-1.5"><input type="checkbox" aria-label={`Mark fee ${r.key}`} checked={marked.includes(r.key)} onChange={() => toggle(r.key)} /></td>
                <td className="px-2 py-1.5"><Combobox dense value={r.flowType} onChange={(v) => patch(r.key, { flowType: v })} options={flowTypes} /></td>
                <td className="px-2 py-1.5">
                  <select aria-label={`Basis, fee ${r.key}`} value={r.basis} onChange={(e) => patch(r.key, e.target.value === 'percent' ? { basis: 'percent', amount: '' } : { basis: 'flat', rate: '' })} className="h-7 w-full rounded-sm border border-line-strong bg-surface px-2 text-md text-ink">
                    <option value="flat">Flat amount</option>
                    <option value="percent">% of principal</option>
                  </select>
                </td>
                <td className="px-2 py-1.5">
                  {r.basis === 'percent' ? (
                    <TextInput dense type="number" min="0" max="100" step="0.0001" aria-label={`Rate (%), fee ${r.key}`} value={r.rate} onChange={(e) => patch(r.key, { rate: e.target.value })} />
                  ) : (
                    <input readOnly tabIndex={-1} aria-label={`Calculated rate (%), fee ${r.key}`} value={rateOf(r) ? `${rateOf(r)}%` : ''} placeholder="—" className="h-7 w-full rounded-sm border border-line bg-surface-readonly px-2 text-right text-md text-ink-secondary" />
                  )}
                </td>
                <td className="px-2 py-1.5">
                  {r.basis === 'percent' ? (
                    <input readOnly tabIndex={-1} aria-label={`Amount, fee ${r.key}`} value={amountOf(r) ? amountOf(r).toLocaleString('en-IN') : ''} placeholder="Rate × principal" className="h-7 w-full rounded-sm border border-line bg-surface-readonly px-2 text-right text-md text-ink-secondary" />
                  ) : (
                    <AmountInput dense label={`Amount, fee ${r.key}`} value={r.amount} onChange={(v) => patch(r.key, { amount: v })} placeholder="e.g. 10,000 or 10K" />
                  )}
                </td>
                <td className="px-2 py-1.5"><DateInput aria-label={`Fee date, ${r.key}`} value={r.date} onChange={(v) => patch(r.key, { date: v })} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-line bg-surface-subtle">
              <td colSpan={4} className="px-2 py-2 font-medium text-ink">Total</td>
              <td className="px-2 py-2 text-right font-medium tabular-nums text-ink">{total ? total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => onChange([...rows, newFeeRow()])}>+ Row</Button>
        <Button variant="secondary" size="sm" disabled={!marked.length} onClick={() => { const left = rows.filter((r) => !marked.includes(r.key)); onChange(left.length ? left : [newFeeRow()]); setMarked([]); }}>Delete marked</Button>
        <Button variant="secondary" size="sm" disabled={!rows.length} onClick={() => setMarked(rows.map((r) => r.key))}>Mark all</Button>
        <Button variant="secondary" size="sm" disabled={!marked.length} onClick={() => setMarked([])}>Demark all</Button>
      </div>
    </Section>
  );
}
