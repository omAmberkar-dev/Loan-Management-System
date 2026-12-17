/*
 * The drawdown form's checks, as the Loans Against Securities drawdown form and its server make them. Shape checks only:
 * SAP applies its own rules when the drawdown is saved and approved.
 *
 * - The start date opens as today, or the sanction's start date when that is later. The end date opens as the end of the
 *   36th month from it, or the sanction's end date when that is sooner.
 * - Both dates are required, the end is not before the start, and both fall within the sanction's start and end date.
 * - The amount is above zero and no more than what the sanction may still draw (its limit less the pending and approved
 *   drawdowns). Editing a pending drawdown gives its own amount back.
 * - The rate is a number from 0.01 to 50. The interest category, calculation method and repayment type are chosen; a
 *   periodic repayment (EMI, Repayment) has a frequency. Maturity waits for its repayment schedule.
 * - Each fee date lies within the drawdown's own start and end date (utils/termRules.ts).
 */
import type { FeeRow } from '../../components/FeesTable';
import type { DrawdownDraft } from '../../types';
import { dmy, feeProblem, tenureEndDate } from '../../utils/termRules.ts';
import { CALC_METHODS, INTEREST_CATEGORIES, PERIODIC_REPAYMENT, REPAYMENT_FREQUENCIES, REPAYMENT_TYPES } from './drawdownOptions.ts';

export const MIN_RATE = 0.01;
export const MAX_RATE = 50;
/* Maturity is offered but cannot be saved until its repayment schedule is built. */
export const AWAITING_STRUCTURE = ['04'];
export const MATURITY_PENDING = "Maturity's repayment structure is not available yet: choose Bullet, EMI or Repayment for now.";

/* The sanction a drawdown is raised against: its dates, as ISO, and what it may still draw. */
export interface SanctionTerms {
  startDate: string;
  endDate: string;
}

const has = (list: { code: string }[], code: string) => list.some((o) => o.code === code);

/* The dates a new drawdown opens with. */
export function newDrawdownDates(sanction: SanctionTerms | undefined, today: string): { startDate: string; endDate: string } {
  const startDate = sanction?.startDate && sanction.startDate > today ? sanction.startDate : today;
  return { startDate, endDate: tenureEndDate(startDate, undefined, sanction?.endDate ?? '') };
}

/* The first problem with the drawdown, or null. `available` is what the sanction may still draw for this drawdown. */
export function drawdownProblem(d: DrawdownDraft, fees: FeeRow[], sanction: SanctionTerms | undefined, available: number): string | null {
  if (!d.sanctionId) return 'Choose an approved sanction.';
  if (!d.startDate) return 'Enter the start date.';
  if (!d.endDate) return 'Enter the end date.';
  if (d.endDate < d.startDate) return 'The drawdown end date cannot be before its start date.';
  if (sanction?.startDate && d.startDate < sanction.startDate) return `The drawdown cannot start before its sanction (${dmy(sanction.startDate)}).`;
  if (sanction?.endDate && d.endDate > sanction.endDate) return `The drawdown cannot end after its sanction (${dmy(sanction.endDate)}).`;
  if (!(Number(d.amount) > 0)) return 'Enter a drawdown amount above zero.';
  if (Number(d.amount) > available) return `The amount cannot exceed the ₹${Math.max(0, available).toLocaleString('en-IN')} this sanction may still draw.`;
  const rate = Number(d.rate);
  if (!d.rate.trim() || !Number.isFinite(rate)) return 'Enter the interest rate, e.g. 8.50.';
  if (rate < MIN_RATE || rate > MAX_RATE) return `Enter an interest rate between ${MIN_RATE} and ${MAX_RATE}.`;
  if (!has(INTEREST_CATEGORIES, d.interestCategory)) return 'Choose the interest category.';
  if (!has(CALC_METHODS, d.calcMethod)) return 'Choose the interest calculation method.';
  if (!has(REPAYMENT_TYPES, d.repaymentType)) return 'Choose the principal repayment type.';
  if (AWAITING_STRUCTURE.includes(d.repaymentType)) return MATURITY_PENDING;
  if (PERIODIC_REPAYMENT.includes(d.repaymentType) && !has(REPAYMENT_FREQUENCIES, d.repaymentFreq)) return 'Choose the principal repayment frequency.';
  return feeProblem(fees, { from: d.startDate, to: d.endDate }, Number(d.amount) || 0);
}
