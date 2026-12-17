/*
 * The checks a sanction's and a drawdown's forms share, as the Loans Against Securities forms make them: the end of the
 * 36th month from a start date, and the Fee/Charges rows (flow type, amount, a date within the start and end date).
 * Shape checks only: SAP applies its own rules when the record is saved.
 */
import type { FeeRow } from '../components/FeesTable';

export const TENURE_MONTHS = 36;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dmy = (iso: string): string => iso.split('-').reverse().join('-');

/* The end of the month that closes `months` months from the start date (25-09-2026 gives 30-09-2029), or `cap` when that is
   sooner. '' for no date. */
export function tenureEndDate(start: string, months = TENURE_MONTHS, cap = ''): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(start);
  if (!m) return '';
  const last = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + months, Number(m[3]) - 1));
  const end = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  // A drawdown ends at its sanction's end when that is sooner.
  return ISO.test(cap) && cap < end ? cap : end;
}

/* What a fee row comes to: its amount, or for a percentage fee its rate of the limit, to the paisa. */
export const feeAmount = (r: FeeRow, principal: number): number =>
  r.basis === 'percent' ? Math.round(principal * (Number(r.rate) || 0)) / 100 : Number(r.amount) || 0;

/* A row left blank is no fee: nothing chosen or typed, and a date that is none or the start date it follows. */
export const isBlankFee = (r: FeeRow, start: string): boolean =>
  !r.flowType && !String(r.amount).trim() && !String(r.rate).trim() && (!r.date || r.date === start);

/* The first problem with the fee rows, or null. `range` is the sanction's start and end date. */
export function feeProblem(rows: FeeRow[], range: { from: string; to: string }, principal: number): string | null {
  let n = 0;
  for (const r of rows) {
    if (isBlankFee(r, range.from)) continue;
    n += 1;
    const at = `Fee/Charges row ${n}: `;
    if (!r.flowType) return `${at}select a flow type.`;
    if (r.basis === 'percent') {
      if (!(Number(r.rate) > 0)) return `${at}enter the percentage, e.g. 1.5.`;
      if (Number(r.rate) > 100) return `${at}the percentage cannot be above 100.`;
      if (!(principal > 0)) return `${at}enter the limit amount first: the fee is its percentage.`;
    } else if (!(Number(r.amount) > 0)) return `${at}enter an amount above zero, e.g. 10,000 or 10K.`;
    if (!ISO.test(r.date)) return `${at}enter a valid date.`;
    if (range.from && r.date < range.from) return `${at}the date must be on or after the start date, ${dmy(range.from)}.`;
    if (range.to && r.date > range.to) return `${at}the date must be on or before the end date, ${dmy(range.to)}.`;
  }
  return null;
}

/* The fee dates after the start date changes: a date that was none, or was the old start date, follows the new one. */
export const followStart = (rows: FeeRow[], oldStart: string, newStart: string): FeeRow[] =>
  rows.map((r) => (!r.date || r.date === oldStart ? { ...r, date: newStart } : r));

/* The end date after the start date changes: an empty one, or the one the old start date gave, follows the new start. */
export const followEnd = (end: string, oldStart: string, newStart: string): string =>
  !end || end === tenureEndDate(oldStart) ? tenureEndDate(newStart) : end;
