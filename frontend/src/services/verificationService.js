/* FS TPI identity checks, through the backend (POST /api/verification). The browser never sees a TPI address or a record. */
import { request } from '../utils/apiClient.js';

/* The checks set up on the server now, e.g. ['GSTIN', 'AADHAAR']. A check not listed is not asked for. */
export const getVerificationServices = () => request('/verification/services').then((r) => r.services.map((s) => String(s).toUpperCase()));

/* One check: { verified, message, fill?, hidden?, masked? }. UDYAM and BANK answer { verified, message } only.
   `context` is the other values the server compares with the record: { pan, ifsc, accountHolderName }. */
export const verifyNumber = (type, value, context) => request('/verification', { method: 'POST', body: { type, value, ...(context && { context }) } });
