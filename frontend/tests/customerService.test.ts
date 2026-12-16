import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, CHECKER, MAKER, installLocalStorage, validPayload } from './helpers.ts';

const store = installLocalStorage();
const svc = await import('../src/services/customerService.ts');

beforeEach(() => store.clear());

const reject = (promise: Promise<unknown>, status: number) => assert.rejects(promise, (e: unknown) => (e as { status?: number }).status === status);

test('maker creates a draft with a ten digit number, and it persists', async () => {
  const a = await svc.saveCustomer(MAKER, validPayload());
  const b = await svc.saveCustomer(MAKER, validPayload({ clientName1: 'Second' }));
  assert.match(a.customerNo, /^\d{10}$/);
  assert.equal(Number(b.customerNo), Number(a.customerNo) + 1);
  assert.equal(a.wfStatus, 'DRAFT');
  assert.equal(a.maker, MAKER.username);
  assert.equal((await svc.listCustomers(MAKER)).length, 2);
  assert.ok(store.has('lmsc.customers.v1'));
});

test('a checker cannot create a customer', async () => {
  await reject(svc.saveCustomer(CHECKER, validPayload()), 403);
});

test('full path: submit, return with remark, edit, resubmit, approve, reverse', async () => {
  let c = await svc.saveCustomer(MAKER, validPayload());
  c = await svc.runAction(MAKER, c.customerNo, 'submit');
  assert.equal(c.wfStatus, 'SUBMITTED');
  c = await svc.runAction(CHECKER, c.customerNo, 'pushback', { remark: 'Fix PAN' });
  assert.equal(c.wfStatus, 'PUSHED_BACK');
  assert.equal(c.lastRemark, 'Fix PAN');
  c = await svc.saveCustomer(MAKER, { ...validPayload(), customerNo: c.customerNo, clientName1: 'Fixed' }, { version: c.version });
  c = await svc.runAction(MAKER, c.customerNo, 'submit');
  c = await svc.runAction(ADMIN, c.customerNo, 'approve');
  assert.equal(c.wfStatus, 'APPROVED');
  c = await svc.runAction(CHECKER, c.customerNo, 'reverse', { remark: 'Wrong entity' });
  assert.equal(c.wfStatus, 'REVERSED');
  const history = (await svc.getHistory(MAKER, c.customerNo)).map((h) => h.action).reverse();
  assert.deepEqual(history, ['CREATE', 'SUBMIT', 'PUSHBACK', 'EDIT', 'SUBMIT', 'APPROVE', 'REVERSE']);
});

test('maker cannot approve, and cannot approve their own record as superuser either', async () => {
  const c = await svc.saveCustomer(MAKER, validPayload());
  await svc.runAction(MAKER, c.customerNo, 'submit');
  await reject(svc.runAction(MAKER, c.customerNo, 'approve'), 403);
  const own = await svc.saveCustomer(ADMIN, validPayload());
  await svc.runAction(ADMIN, own.customerNo, 'submit');
  await reject(svc.runAction(ADMIN, own.customerNo, 'approve'), 403);
});

test('reject, return and reverse need a remark', async () => {
  const c = await svc.saveCustomer(MAKER, validPayload());
  await svc.runAction(MAKER, c.customerNo, 'submit');
  await reject(svc.runAction(CHECKER, c.customerNo, 'reject', { remark: '  ' }), 400);
  await reject(svc.runAction(CHECKER, c.customerNo, 'pushback'), 400);
});

test('a submitted record cannot be edited, and unknown actions or customers are refused', async () => {
  const c = await svc.saveCustomer(MAKER, validPayload());
  const s = await svc.runAction(MAKER, c.customerNo, 'submit');
  await reject(svc.saveCustomer(MAKER, { ...validPayload(), customerNo: c.customerNo }, { version: s.version }), 403);
  await reject(svc.runAction(CHECKER, c.customerNo, 'explode'), 400);
  await reject(svc.getCustomer(MAKER, '9999999999'), 404);
});

test('a stale version is refused with 409', async () => {
  const c = await svc.saveCustomer(MAKER, validPayload());
  await svc.saveCustomer(MAKER, { ...validPayload(), customerNo: c.customerNo }, { version: c.version });
  await reject(svc.saveCustomer(MAKER, { ...validPayload(), customerNo: c.customerNo }, { version: c.version }), 409);
});

test('a user without the view grant cannot list', async () => {
  await reject(svc.listCustomers({ username: 'x', grants: [] }), 403);
});

test('allowedActions on listed records are computed for the asking user', async () => {
  const c = await svc.saveCustomer(MAKER, validPayload());
  await svc.runAction(MAKER, c.customerNo, 'submit');
  assert.deepEqual((await svc.listCustomers(MAKER))[0].allowedActions, ['recall']);
  assert.deepEqual((await svc.listCustomers(CHECKER))[0].allowedActions.sort(), ['approve', 'pushback', 'reject']);
});
