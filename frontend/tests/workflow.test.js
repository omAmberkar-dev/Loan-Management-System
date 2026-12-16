import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedActions, canEdit } from '../src/services/customerWorkflow.js';
import { ADMIN, CHECKER, MAKER } from './helpers.js';

const rec = (wfStatus, maker = MAKER.username) => ({ wfStatus, maker });

test('maker: submit a draft, recall own submission, nothing on approved', () => {
  assert.deepEqual(allowedActions(MAKER, rec('DRAFT')), ['submit']);
  assert.deepEqual(allowedActions(MAKER, rec('PUSHED_BACK')), ['submit']);
  assert.deepEqual(allowedActions(MAKER, rec('SUBMITTED')), ['recall']);
  assert.deepEqual(allowedActions(MAKER, rec('APPROVED')), []);
});

test('another maker cannot act as checker on a submitted record', () => {
  const other = { username: 'second.maker', grants: MAKER.grants };
  assert.deepEqual(allowedActions(other, rec('SUBMITTED')), []);
});

test('checker: approve, return, reject a submission; reverse an approval', () => {
  assert.deepEqual(allowedActions(CHECKER, rec('SUBMITTED')).sort(), ['approve', 'pushback', 'reject']);
  assert.deepEqual(allowedActions(CHECKER, rec('APPROVED')), ['reverse']);
  assert.deepEqual(allowedActions(CHECKER, rec('DRAFT')), []);
  assert.deepEqual(allowedActions(CHECKER, rec('REJECTED')), []);
});

test('maker-checker: nobody acts as checker on a record they made, superuser included', () => {
  const own = rec('SUBMITTED', ADMIN.username);
  assert.deepEqual(allowedActions(ADMIN, own), ['recall']);
  assert.deepEqual(allowedActions(CHECKER, rec('APPROVED', CHECKER.username)), []);
  assert.ok(allowedActions(ADMIN, rec('SUBMITTED')).includes('approve'));
});

test('only draft or returned records are editable, and only with the edit grant', () => {
  assert.equal(canEdit(MAKER, rec('DRAFT')), true);
  assert.equal(canEdit(MAKER, rec('PUSHED_BACK')), true);
  assert.equal(canEdit(MAKER, rec('SUBMITTED')), false);
  assert.equal(canEdit(CHECKER, rec('DRAFT')), false);
});
