/* FS TPI identity checks, through the backend (POST /api/verification). The browser never sees a TPI address or a record. */
import type { VerificationResult } from '../types/customer.ts';
import { request } from '../utils/apiClient.ts';

/* The checks set up on the server now, e.g. ['GSTIN', 'AADHAAR']. A check not listed is not asked for. */
export const getVerificationServices = (): Promise<string[]> =>
  request<{ services: unknown[] }>('/verification/services').then((r) => r.services.map((s) => String(s).toUpperCase()));

/* The other values the server compares with the record. */
export interface VerificationContext {
  pan?: string;
  ifsc?: string;
  accountHolderName?: string;
  /** A bank account asked for by its number alone: the server fills the rest if the account is under the customer's own PAN. */
  lookup?: string;
  /** An Aadhaar check compares the date of birth with the record. */
  dateOfBirth?: string;
}

/* One check: { verified, message, fill?, hidden?, masked? }. UDYAM and BANK answer { verified, message } only. */
export const verifyNumber = (type: string, value: string, context?: VerificationContext): Promise<VerificationResult> =>
  request<VerificationResult>('/verification', { method: 'POST', body: { type, value, ...(context && { context }) } });
