/*
 * Customer data access. Screens call only these functions.
 *
 * Today the records live in LocalStorage (prototype only, see storage/localStore.js). Every function is
 * async and takes the signed-in user, so replacing the body with a call through utils/apiClient.js to the
 * backend (and on to SAP) changes nothing in the screens. SAP will also take over the checks marked
 * "SAP does this" below.
 */
import { can } from '../auth/permissions.ts';
import type { CustomerPayload, CustomerRecord, CustomerView, HistoryEntry, WorkflowAction } from '../types/customer.ts';
import { ApiError } from '../utils/apiClient.ts';
import { readJson, writeJson } from './storage/localStore.ts';
import { ACTIONS, STATUS, allowedActions, canEdit } from './customerWorkflow.ts';
import type { ActionRule, Actor } from './customerWorkflow.ts';

const RECORDS = 'customers.v1';
const HISTORY = 'customerHistory.v1';
const SEQUENCE = 'customerSeq.v1';
const FIRST_NUMBER = 1000000001; // ten digits, like an SAP business partner number

const now = (): string => new Date().toISOString();
const readAll = (): CustomerRecord[] => readJson<CustomerRecord[]>(RECORDS, []);
const forUser = (user: Actor, record: CustomerRecord): CustomerView => ({ ...record, allowedActions: allowedActions(user, record), canEdit: canEdit(user, record) });

function nextNumber(): string {
  const n = readJson<number>(SEQUENCE, FIRST_NUMBER);
  writeJson(SEQUENCE, n + 1);
  return String(n);
}

function addHistory(entry: Omit<HistoryEntry, 'id' | 'at'>): void {
  const rows = readJson<HistoryEntry[]>(HISTORY, []);
  rows.push({ id: rows.length + 1, at: now(), ...entry });
  writeJson(HISTORY, rows);
}

function find(records: CustomerRecord[], customerNo: string): CustomerRecord {
  const record = records.find((r) => r.customerNo === customerNo);
  if (!record) throw new ApiError('Customer not found.', 404);
  return record;
}

function requireVersion(record: CustomerRecord, version: number | undefined): void {
  // Optimistic lock (ARCHITECTURE section 4): a stale screen gets a 409 instead of overwriting.
  if (version !== undefined && version !== record.version) {
    throw new ApiError('This customer was changed by someone else. Refresh and try again.', 409);
  }
}

export async function listCustomers(user: Actor): Promise<CustomerView[]> {
  if (!can(user, 'customer', 'view')) throw new ApiError('You do not have access to customers.', 403);
  return readAll().map((r) => forUser(user, r));
}

export async function getCustomer(user: Actor, customerNo: string): Promise<CustomerView> {
  if (!can(user, 'customer', 'view')) throw new ApiError('You do not have access to customers.', 403);
  return forUser(user, find(readAll(), customerNo));
}

export async function getHistory(user: Actor, customerNo: string): Promise<HistoryEntry[]> {
  if (!can(user, 'customer', 'view')) throw new ApiError('You do not have access to customers.', 403);
  return readJson<HistoryEntry[]>(HISTORY, []).filter((h) => h.customerNo === customerNo).reverse();
}

/* Creates a draft (no customerNo in the payload) or changes one (SAP does this: field rules, duplicate checks). */
export async function saveCustomer(user: Actor, payload: CustomerPayload, { version }: { version?: number } = {}): Promise<CustomerView> {
  const records = readAll();
  if (!payload.customerNo) {
    if (!can(user, 'customer', 'create')) throw new ApiError('You are not allowed to create customers.', 403);
    const record: CustomerRecord = {
      ...payload,
      customerNo: nextNumber(),
      wfStatus: STATUS.DRAFT,
      maker: user.username,
      checker: null,
      lastRemark: '',
      version: 1,
      createdBy: user.username,
      createdAt: now(),
      changedBy: user.username,
      changedAt: now(),
    };
    writeJson(RECORDS, [...records, record]);
    addHistory({ customerNo: record.customerNo, actor: user.username, action: 'CREATE', from: null, to: STATUS.DRAFT, remark: '' });
    return forUser(user, record);
  }

  const current = find(records, payload.customerNo);
  requireVersion(current, version);
  if (!canEdit(user, current)) throw new ApiError('This customer cannot be edited in its current status.', 403);
  const updated = { ...current, ...payload, version: current.version + 1, changedBy: user.username, changedAt: now() };
  writeJson(RECORDS, records.map((r) => (r.customerNo === updated.customerNo ? updated : r)));
  addHistory({ customerNo: updated.customerNo, actor: user.username, action: 'EDIT', from: current.wfStatus, to: updated.wfStatus, remark: '' });
  return forUser(user, updated);
}

/* Runs a workflow action (submit, recall, approve, pushback, reject, reverse). SAP does this in ZCL_FS_WEB_WF. */
export async function runAction(
  user: Actor,
  customerNo: string,
  action: string,
  { remark = '', version }: { remark?: string; version?: number } = {},
): Promise<CustomerView> {
  const rule = ACTIONS[action as WorkflowAction] as ActionRule | undefined;
  if (!rule) throw new ApiError('Unknown action.', 400);
  const records = readAll();
  const current = find(records, customerNo);
  requireVersion(current, version);
  if (!allowedActions(user, current).includes(action as WorkflowAction)) {
    throw new ApiError(`You cannot ${rule.label.toLowerCase()} this customer.`, 403);
  }
  if (rule.remark && !remark.trim()) throw new ApiError('A remark is required for this action.', 400);

  const updated = {
    ...current,
    wfStatus: rule.to,
    lastRemark: remark.trim(),
    checker: rule.checker ? user.username : current.checker,
    version: current.version + 1,
    changedBy: user.username,
    changedAt: now(),
  };
  writeJson(RECORDS, records.map((r) => (r.customerNo === customerNo ? updated : r)));
  addHistory({ customerNo, actor: user.username, action: action.toUpperCase(), from: current.wfStatus, to: rule.to, remark: remark.trim() });
  return forUser(user, updated);
}
