import assert from 'node:assert/strict';
import test from 'node:test';
import { drawdownProblem, newDrawdownDates } from '../src/pages/Drawdowns/drawdownRules.ts';
import type { DrawdownDraft } from '../src/types/drawdown.ts';
import type { FeeRow } from '../src/components/FeesTable/fees.ts';

const sanction = { startDate: '2026-12-01', endDate: '2027-11-30' };
const draft = (over: Partial<DrawdownDraft> = {}): DrawdownDraft => ({
  sanctionId: 'S1', companyCode: '9990', amount: '100000', startDate: '2026-12-10', endDate: '2027-06-30', repaymentType: '02',
  repaymentFreq: '', interestCategory: '1', rate: '8.5', calcMethod: '3', monthEnd: false, remarks: '', ...over,
});
const problem = (over: Partial<DrawdownDraft> = {}, fees: FeeRow[] = [], available = 500000) => drawdownProblem(draft(over), fees, sanction, available);
const fee = (over: Partial<FeeRow> = {}): FeeRow => ({ key: 1, flowType: 'F1', basis: 'flat', rate: '', amount: '500', date: '2026-12-10', ...over });

test('a valid drawdown has no problem', () => assert.equal(problem(), null));

test('a new drawdown starts today, or on the sanction start when that is later, and ends at the 36th month or the sanction end', () => {
  assert.deepEqual(newDrawdownDates(sanction, '2026-12-17'), { startDate: '2026-12-17', endDate: '2027-11-30' });
  assert.deepEqual(newDrawdownDates(sanction, '2026-11-01'), { startDate: '2026-12-01', endDate: '2027-11-30' });
  assert.deepEqual(newDrawdownDates({ startDate: '2026-01-01', endDate: '2040-01-01' }, '2026-12-17'), { startDate: '2026-12-17', endDate: '2029-12-31' });
});

test('both dates are required and in order', () => {
  assert.equal(problem({ startDate: '' }), 'Enter the start date.');
  assert.equal(problem({ endDate: '' }), 'Enter the end date.');
  assert.equal(problem({ startDate: '2026-12-20', endDate: '2026-12-10' }), 'The drawdown end date cannot be before its start date.');
  assert.equal(problem({ startDate: '2026-12-20', endDate: '2026-12-20' }), null);
});

test('both dates fall within the sanction', () => {
  assert.equal(problem({ startDate: '2026-11-30' }), 'The drawdown cannot start before its sanction (01-12-2026).');
  assert.equal(problem({ endDate: '2027-12-01' }), 'The drawdown cannot end after its sanction (30-11-2027).');
  assert.equal(problem({ startDate: '2026-12-01', endDate: '2027-11-30' }), null);
});

test('the amount is above zero and within what the sanction may still draw', () => {
  assert.equal(problem({ amount: '0' }), 'Enter a drawdown amount above zero.');
  assert.match(problem({ amount: '600000' }) ?? '', /cannot exceed the ₹5,00,000 this sanction may still draw/);
  assert.equal(problem({ amount: '500000' }), null);
});

test('the rate is a number from 0.01 to 50', () => {
  assert.equal(problem({ rate: '' }), 'Enter the interest rate, e.g. 8.50.');
  assert.match(problem({ rate: '0' }) ?? '', /between 0.01 and 50/);
  assert.match(problem({ rate: '50.5' }) ?? '', /between 0.01 and 50/);
  assert.equal(problem({ rate: '50' }), null);
});

test('the interest and repayment terms are chosen', () => {
  assert.equal(problem({ interestCategory: '' }), 'Choose the interest category.');
  assert.equal(problem({ calcMethod: '' }), 'Choose the interest calculation method.');
  assert.equal(problem({ repaymentType: '' }), 'Choose the principal repayment type.');
  assert.match(problem({ repaymentType: '04' }) ?? '', /Maturity's repayment structure is not available yet/);
});

test('a periodic repayment needs a frequency', () => {
  assert.equal(problem({ repaymentType: '03' }), 'Choose the principal repayment frequency.');
  assert.equal(problem({ repaymentType: '03', repaymentFreq: '01' }), null);
  assert.equal(problem({ repaymentType: '02' }), null);
});

test('each fee date lies within the drawdown start and end', () => {
  assert.equal(problem({}, [fee()]), null);
  assert.match(problem({}, [fee({ date: '2026-12-09' })]) ?? '', /on or after the start date, 10-12-2026/);
  assert.match(problem({}, [fee({ date: '2027-07-01' })]) ?? '', /on or before the end date, 30-06-2027/);
  assert.match(problem({}, [fee({ flowType: '' })]) ?? '', /select a flow type/);
});
