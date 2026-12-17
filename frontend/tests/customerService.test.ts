/* The customer service calls the backend; nothing is stored in the browser. Fetch is replaced, so no network is used. */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validPayload } from './helpers.ts';
import { ApiError } from '../src/utils/apiClient.ts';

const svc = await import('../src/services/customerService.ts');

interface Call {
  url: string;
  method: string;
  body: unknown;
}
let calls: Call[] = [];

/* Answers every call with `reply` and records what was asked. */
function fakeFetch(reply: unknown, status = 200) {
  calls = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify(reply), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

beforeEach(() => {
  calls = [];
});

test('the register is read from the backend and unwrapped', async () => {
  fakeFetch({ customers: [{ customerNo: '1000000001' }] });
  const rows = await svc.listCustomers();
  assert.equal(rows.length, 1);
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['GET', '/api/customers']]);
});

test('one customer and its history have their own addresses', async () => {
  fakeFetch({ customerNo: '1000000001' });
  await svc.getCustomer('1000000001');
  fakeFetch({ history: [{ id: 1 }] });
  const history = await svc.getHistory('1000000001');
  assert.equal(history.length, 1);
  assert.equal(calls[0].url, '/api/customers/1000000001/history');
});

test('a payload without a customer number is a create (POST) and sends no version', async () => {
  fakeFetch({ customerNo: '1000000002' });
  await svc.saveCustomer(validPayload());
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['POST', '/api/customers']]);
  assert.equal((calls[0].body as { version?: unknown }).version, undefined);
});

test('a payload with a customer number is an update (PATCH) that carries the version it read', async () => {
  fakeFetch({ customerNo: '1000000001' });
  await svc.saveCustomer({ ...validPayload(), customerNo: '1000000001' }, { version: 'etag-7' });
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['PATCH', '/api/customers/1000000001']]);
  assert.equal((calls[0].body as { version: string }).version, 'etag-7');
});

test('a workflow action is a POST named after the action, with the remark and version', async () => {
  fakeFetch({ customerNo: '1000000001' });
  await svc.runAction('1000000001', 'pushback', { remark: 'Fix the PAN', version: 3 });
  assert.deepEqual(calls.map((c) => [c.method, c.url]), [['POST', '/api/customers/1000000001/actions/pushback']]);
  assert.deepEqual(calls[0].body, { remark: 'Fix the PAN', version: 3 });
});

test('a customer number is escaped in the address', async () => {
  fakeFetch({});
  await svc.getCustomer('a/b?c');
  assert.equal(calls[0].url, '/api/customers/a%2Fb%3Fc');
});

test("SAP's answer is passed on: a 503 and a 409 reach the screen with their status and message", async () => {
  fakeFetch({ message: 'Customer data comes from the SAP CUSTOMER service, which is not published yet.' }, 503);
  await assert.rejects(svc.listCustomers(), (e: unknown) => e instanceof ApiError && e.status === 503 && /not published/.test(e.message));
  fakeFetch({ message: 'This customer was changed by someone else.' }, 409);
  await assert.rejects(svc.runAction('1', 'submit'), (e: unknown) => e instanceof ApiError && e.status === 409);
});

test('nothing is written to browser storage', async () => {
  const writes: string[] = [];
  (globalThis as unknown as { window: unknown }).window = { localStorage: { setItem: (k: string) => writes.push(k), getItem: () => null } };
  fakeFetch({ customers: [], customerNo: '1' });
  await svc.listCustomers();
  await svc.saveCustomer(validPayload());
  assert.deepEqual(writes, []);
});
