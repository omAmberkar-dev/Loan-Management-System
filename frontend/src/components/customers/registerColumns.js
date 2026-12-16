import { describe } from '../../services/masterDataService.js';
import { STATUS_LABEL } from '../../services/customerWorkflow.js';
import { formatDay } from '../../utils/dates.js';
import { readJson, writeJson } from '../../services/storage/localStore.js';

/* Register columns (the reference HTML's REG_COLS) plus Status. `value` gives the plain text used for display, sort and export. */
export const COLUMNS = [
  { key: 'customerNo', label: 'Customer No', value: (r) => r.customerNo },
  { key: 'clientName1', label: 'Customer Name', value: (r) => r.clientName1 },
  { key: 'partnerType', label: 'Partner Type', value: (r, md) => describe(md.partnerType, r.partnerType) },
  { key: 'city', label: 'City', value: (r) => r.primaryAddress.city },
  { key: 'stateName', label: 'State', value: (r) => r.primaryAddress.stateName },
  { key: 'countryCode', label: 'Country', value: (r) => r.primaryAddress.countryCode },
  { key: 'mobile1', label: 'Mobile No', value: (r) => r.communication.mobile1 },
  { key: 'email1', label: 'Email', value: (r) => r.communication.email1 },
  { key: 'wfStatus', label: 'Status', value: (r) => STATUS_LABEL[r.wfStatus] ?? r.wfStatus },
  { key: 'createdOn', label: 'Created On', value: (r) => formatDay(r.createdAt), sort: (r) => r.createdAt },
];

export const PAGE_SIZES = [10, 18, 25, 50];
const KEY = 'ui.registerColumns.v1';
export const DEFAULT_ORDER = COLUMNS.slice(1).map((c) => c.key);

/* Customer No always stays first; unknown or missing keys are repaired. */
export function normalizeOrder(list) {
  const known = new Set(DEFAULT_ORDER);
  const seen = new Set();
  const kept = (Array.isArray(list) ? list : []).filter((k) => known.has(k) && !seen.has(k) && seen.add(k));
  return [...kept, ...DEFAULT_ORDER.filter((k) => !seen.has(k))];
}

export const loadOrder = () => normalizeOrder(readJson(KEY, DEFAULT_ORDER));
export const saveOrder = (order) => writeJson(KEY, normalizeOrder(order));

export function orderedColumns(order) {
  const byKey = Object.fromEntries(COLUMNS.map((c) => [c.key, c]));
  return [byKey.customerNo, ...normalizeOrder(order).map((k) => byKey[k])];
}
