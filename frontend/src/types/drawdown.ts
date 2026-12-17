/*
 * Drawdown shapes. A drawdown is a disbursement against an approved sanction. The maker saves it pending in the SAP
 * loan service; the checker's approval creates the loan in SAP (interest rate instrument). SAP decides the status,
 * the allowed actions and the maker-checker rule. The form fields follow the Loans Against Securities drawdown form.
 */

/** The create form. Amounts are strings until validated, as typed. Interest frequency is always Monthly. */
export interface DrawdownDraft {
  sanctionId: string;
  companyCode: string;
  amount: string;
  startDate: string;
  endDate: string;
  repaymentType: string;
  repaymentFreq: string;
  interestCategory: string;
  rate: string;
  calcMethod: string;
  monthEnd: boolean;
  remarks: string;
}

/** One row of the drawdown list. `allowedActions` is the list of buttons the row offers. */
export interface Drawdown {
  drawdownId: string;
  sanctionId: string;
  companyCode: string;
  amount: number;
  currency: string;
  rate: number;
  startDate: string;
  endDate: string;
  status: 'pending' | 'approved' | 'rejected';
  /** SAP's step: Draft, Submitted, Pushed back, Approved, Rejected or Cancelled. */
  stage?: string;
  /** The last remark on the row, such as the checker's push-back reason. */
  remark?: string;
  dealNumber: string;
  allowedActions: string[];
}

export interface DrawdownFilter {
  sanctionFrom: string;
  sanctionTo: string;
  drawdownFrom: string;
  drawdownTo: string;
  status: '' | Drawdown['status'];
}
