/*
 * Customer data access. Screens call only these functions.
 *
 * Every customer lives in SAP. These functions call the backend (/api/customers), which calls SAP's CUSTOMER service.
 * Nothing is kept in the browser. The backend answers each customer with the actions this user may take (`allowedActions`)
 * and whether it can be edited (`canEdit`); SAP decides both, together with every status change and the maker-checker rule.
 * `version` is SAP's ETag: send back the one you read, and a stale write is refused with a 409.
 */
import type { CustomerPayload, CustomerView, HistoryEntry } from '../types/customer.ts';
import { request } from '../utils/apiClient.ts';

const path = (customerNo: string): string => `/customers/${encodeURIComponent(customerNo)}`;

export const listCustomers = (): Promise<CustomerView[]> =>
  request<{ customers: CustomerView[] }>('/customers', { cache: 'no-store' }).then((r) => r.customers);

export const getCustomer = (customerNo: string): Promise<CustomerView> =>
  request<CustomerView>(path(customerNo), { cache: 'no-store' });

export const getHistory = (customerNo: string): Promise<HistoryEntry[]> =>
  request<{ history: HistoryEntry[] }>(`${path(customerNo)}/history`, { cache: 'no-store' }).then((r) => r.history);

/* Creates a draft (no customerNo in the payload) or changes one that is still editable. */
export const saveCustomer = (payload: CustomerPayload, { version }: { version?: string | number } = {}): Promise<CustomerView> =>
  payload.customerNo
    ? request<CustomerView>(path(payload.customerNo), { method: 'PATCH', body: { payload, version } })
    : request<CustomerView>('/customers', { method: 'POST', body: { payload } });

/* Runs a workflow action (submit, recall, approve, pushback, reject, reverse). SAP does the work. */
export const runAction = (
  customerNo: string,
  action: string,
  { remark = '', version }: { remark?: string; version?: string | number } = {},
): Promise<CustomerView> =>
  request<CustomerView>(`${path(customerNo)}/actions/${encodeURIComponent(action)}`, { method: 'POST', body: { remark, version } });
