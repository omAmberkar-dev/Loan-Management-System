/*
 * Sanction shapes, aligned with the sanction table fields R002 writes (and R003 lists).
 * Draft until the sanction OData service is wired by the backend. SAP decides status, allowed actions and maker-checker.
 * The fields below are the ones the user fills in on screen. SAP and the backend fill the rest (sanction ID,
 * transaction number, loan account number, status, lifecycle status, logs).
 * Product category: LOAN (a loan sanction) or DEB (a debenture, keyed by ISIN). The debenture fields apply only to DEB.
 */

export type SanctionCategory = 'LOAN' | 'DEB';

/** The create form (R002). Amounts are strings until validated, as typed. */
export interface SanctionDraft {
  companyCode: string;
  customerId: string;
  productType: string;
  productCategory: SanctionCategory | '';
  startDate: string;
  endDate: string;
  limitAmount: string;
  penalCharges: string;
  addInterest: string;
  incremental: boolean;
  interestType: string;
  isSecured: boolean;
  gstNumber: string;
  /* Debenture fields, used only when productCategory is DEB. */
  isin: string;
  issueStart: string;
  issueEnd: string;
  issueInterest: string;
  faceValue: string;
  intCalc: string;
  intFreq: string;
  redemptionPrincipal: string;
  remarks: string;
}

/** One row of the approval list (R003). `allowedActions` comes from SAP for this user. */
export interface Sanction {
  sanctionId: string;
  companyCode: string;
  customer: string;
  customerName: string;
  productCategory: SanctionCategory;
  limitAmount: number;
  currency: string;
  startDate: string;
  endDate: string;
  status: 'pending' | 'approved' | 'rejected';
  /** SAP's step: Draft, Submitted, Pushed back, Approved, Rejected or Cancelled. */
  stage?: string;
  /** The last remark on the row, such as the checker's push-back reason. */
  remark?: string;
  /** The SAP facility made when the sanction was approved; blank until then. */
  dealNumber: string;
  allowedActions: string[];
}

/** R003's filters: business partner and sanction ranges, status, and company code. */
export interface SanctionFilter {
  customerFrom: string;
  customerTo: string;
  sanctionFrom: string;
  sanctionTo: string;
  status: '' | Sanction['status'];
}
