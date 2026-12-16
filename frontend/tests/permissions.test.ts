import test from 'node:test';
import assert from 'node:assert/strict';
import { can, isSuperuser } from '../src/auth/permissions.ts';
import { ADMIN, CHECKER, MAKER } from './helpers.ts';

test('wildcard area grants match any area for that action only', () => {
  assert.equal(can(MAKER, 'customer', 'create'), true);
  assert.equal(can(MAKER, 'sanction', 'create'), true);
  assert.equal(can(MAKER, 'customer', 'approve'), false);
});

test('checker can approve and reverse but not create or edit', () => {
  for (const a of ['approve', 'reject', 'return', 'reverse']) assert.equal(can(CHECKER, 'customer', a), true);
  for (const a of ['create', 'edit', 'submit']) assert.equal(can(CHECKER, 'customer', a), false);
});

test('only the superuser grant reaches users:manage', () => {
  assert.equal(can(ADMIN, 'users', 'manage'), true);
  assert.equal(isSuperuser(ADMIN), true);
  assert.equal(can(MAKER, 'users', 'manage'), false);
  assert.equal(can(CHECKER, 'users', 'manage'), false);
  assert.equal(isSuperuser(MAKER), false);
});

test('missing user or grants is denied', () => {
  assert.equal(can(null, 'customer', 'view'), false);
  assert.equal(can({}, 'customer', 'view'), false);
});
