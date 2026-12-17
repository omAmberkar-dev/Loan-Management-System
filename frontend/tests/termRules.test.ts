import assert from 'node:assert/strict';
import test from 'node:test';
import { feeProblem, followEnd, followStart, isBlankFee, tenureEndDate } from '../src/utils/termRules.ts';
import type { FeeRow } from '../src/components/FeesTable/fees.ts';

const row = (over: Partial<FeeRow> = {}): FeeRow => ({ key: 1, flowType: '', basis: 'flat', rate: '', amount: '', date: '', ...over });
const range = { from: '2026-12-01', to: '2027-11-30' };

test('the end date is the end of the 36th month from the start', () => {
  assert.equal(tenureEndDate('2026-09-25'), '2029-09-30');
  assert.equal(tenureEndDate('2026-12-01'), '2029-11-30');
  assert.equal(tenureEndDate('not a date'), '');
});

test('the end date follows the start date until it is changed', () => {
  assert.equal(followEnd('', '', '2026-12-01'), '2029-11-30');
  assert.equal(followEnd('2029-11-30', '2026-12-01', '2027-01-15'), '2030-01-31');
  assert.equal(followEnd('2028-06-30', '2026-12-01', '2027-01-15'), '2028-06-30');
});

test('a fee date follows the start date until the maker picks another', () => {
  const rows = [row({ date: '' }), row({ key: 2, date: '2026-12-01' }), row({ key: 3, date: '2027-03-10' })];
  assert.deepEqual(followStart(rows, '2026-12-01', '2026-12-05').map((r) => r.date), ['2026-12-05', '2026-12-05', '2027-03-10']);
});

test('a wholly blank row is no fee', () => {
  assert.equal(isBlankFee(row(), range.from), true);
  assert.equal(isBlankFee(row({ date: '2026-12-01' }), range.from), true);
  assert.equal(isBlankFee(row({ amount: '1000' }), range.from), false);
  assert.equal(feeProblem([row()], range, 0), null);
});

test('a fee row needs a flow type and an amount above zero', () => {
  assert.equal(feeProblem([row({ amount: '1000', date: '2026-12-02' })], range, 0), 'Fee/Charges row 1: select a flow type.');
  assert.match(feeProblem([row({ flowType: 'F1', amount: '0', date: '2026-12-02' })], range, 0) ?? '', /enter an amount above zero/);
  assert.match(feeProblem([row({ flowType: 'F1', amount: '500' })], range, 0) ?? '', /enter a valid date/);
});

test('a percentage fee needs a rate between 0 and 100 and the limit', () => {
  const pct = row({ flowType: 'F1', basis: 'percent', date: '2026-12-02' });
  assert.match(feeProblem([{ ...pct, rate: '' }], range, 1000000) ?? '', /enter the percentage/);
  assert.match(feeProblem([{ ...pct, rate: '101' }], range, 1000000) ?? '', /cannot be above 100/);
  assert.match(feeProblem([{ ...pct, rate: '1.5' }], range, 0) ?? '', /enter the limit amount first/);
  assert.equal(feeProblem([{ ...pct, rate: '1.5' }], range, 1000000), null);
});

test('a fee date lies within the start and end date, both included', () => {
  const ok = (date: string) => feeProblem([row({ flowType: 'F1', amount: '500', date })], range, 0);
  assert.equal(ok('2026-12-01'), null);
  assert.equal(ok('2027-11-30'), null);
  assert.equal(ok('2026-11-30'), 'Fee/Charges row 1: the date must be on or after the start date, 01-12-2026.');
  assert.equal(ok('2027-12-01'), 'Fee/Charges row 1: the date must be on or before the end date, 30-11-2027.');
});

test('rows are numbered without the blank ones', () => {
  const rows = [row(), row({ key: 2, flowType: 'F1', amount: '0', date: '2026-12-02' })];
  assert.match(feeProblem(rows, range, 0) ?? '', /^Fee\/Charges row 1:/);
});
