/* Amount entry: shorthand and grouping become the plain number; unreadable entries are errors. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { indian, parseAmount } from '../src/utils/amount.ts';

test('shorthand units become the plain number', () => {
  assert.deepEqual(parseAmount('1L'), { value: 100000 });
  assert.deepEqual(parseAmount('10K'), { value: 10000 });
  assert.deepEqual(parseAmount('10T'), { value: 10000 });
  assert.deepEqual(parseAmount('1 crore'), { value: 10000000 });
  assert.deepEqual(parseAmount('2.5 lakhs'), { value: 250000 });
  assert.deepEqual(parseAmount('₹ 50H'), { value: 5000 });
});

test('grouped and plain numbers are read', () => {
  assert.deepEqual(parseAmount('20,00,000'), { value: 2000000 });
  assert.deepEqual(parseAmount('10,100,000'), { value: 10100000 });
  assert.deepEqual(parseAmount('2000000'), { value: 2000000 });
});

test('empty input is no value, not an error', () => {
  assert.deepEqual(parseAmount(''), { value: null });
});

test('unreadable entries are errors, not guesses', () => {
  assert.ok(parseAmount('10M').error);
  assert.ok(parseAmount('1,5').error);
  assert.ok(parseAmount('10 L L').error);
  assert.ok(parseAmount('1.234L').error === undefined);
});

test('amounts display in Indian grouping', () => {
  assert.equal(indian(1000000), '10,00,000');
  assert.equal(indian(100000), '1,00,000');
  assert.equal(indian(null), '');
});
