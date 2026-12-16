/*
 * Prototype stand-in for the SAP workflow class (ZCL_FS_WEB_WF, ARCHITECTURE section 6).
 *
 * AGENTS.md says status rules belong in SAP, not in React. With no SAP connection the prototype needs
 * somewhere to run them, so they live here, behind customerService, and nowhere else. Screens never call
 * this file: they show whatever `allowedActions` the service returns for the signed-in user, which is
 * exactly the contract SAP will honour. Delete this file when SAP computes allowedActions itself.
 */
import { can } from '../auth/permissions.ts';
import type { CustomerRecord, WorkflowAction, WorkflowStatus } from '../types/customer.ts';

export const STATUS: Record<WorkflowStatus, WorkflowStatus> = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  PUSHED_BACK: 'PUSHED_BACK',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  REVERSED: 'REVERSED',
};

export const STATUS_LABEL: Record<WorkflowStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PUSHED_BACK: 'Returned',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  REVERSED: 'Reversed',
};

export const STATUS_TONE: Record<WorkflowStatus, 'neutral' | 'info' | 'warning' | 'success' | 'error'> = {
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  PUSHED_BACK: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  REVERSED: 'error',
};

/*
 * action -> { from, to, grant, remark }
 *   recall    the maker takes their own submitted record back to draft (grant "return")
 *   pushback  a checker returns it to the maker with a remark (grants "return" and "approve")
 */
export interface ActionRule {
  from: WorkflowStatus[];
  to: WorkflowStatus;
  grant: string;
  label: string;
  remark?: boolean;
  checker?: boolean;
}

export const ACTIONS: Record<WorkflowAction, ActionRule> = {
  submit: { from: [STATUS.DRAFT, STATUS.PUSHED_BACK], to: STATUS.SUBMITTED, grant: 'submit', label: 'Submit' },
  recall: { from: [STATUS.SUBMITTED], to: STATUS.DRAFT, grant: 'return', label: 'Recall' },
  approve: { from: [STATUS.SUBMITTED], to: STATUS.APPROVED, grant: 'approve', label: 'Approve', checker: true },
  pushback: { from: [STATUS.SUBMITTED], to: STATUS.PUSHED_BACK, grant: 'return', label: 'Return', remark: true, checker: true },
  reject: { from: [STATUS.SUBMITTED], to: STATUS.REJECTED, grant: 'reject', label: 'Reject', remark: true, checker: true },
  reverse: { from: [STATUS.APPROVED], to: STATUS.REVERSED, grant: 'reverse', label: 'Reverse', remark: true, checker: true },
};

export type Actor = { username: string; grants?: string[] };

const isMaker = (user: Actor, record: { maker: string }): boolean => record.maker === user.username;

/*
 * Who may reverse an APPROVED customer. The grant and maker-checker rules above already apply; this adds
 * any extra restriction on top. SAP will own this rule later, so keep it small.
 *
 * TODO(human): decide the reversal policy. record has { checker, changedAt, wfStatus, maker }.
 * Today any holder of the reverse grant may reverse any approved customer.
 */
function canReverse(user: Actor, record: CustomerRecord): boolean {
  void user;
  void record;
  return true;
}

export function canEdit(user: Actor, record: CustomerRecord): boolean {
  return can(user, 'customer', 'edit') && [STATUS.DRAFT, STATUS.PUSHED_BACK].includes(record.wfStatus);
}

/* The workflow actions this user may take on this record right now. */
export function allowedActions(user: Actor, record: CustomerRecord): WorkflowAction[] {
  return (Object.entries(ACTIONS) as [WorkflowAction, ActionRule][])
    .filter(([name, rule]) => {
      if (!rule.from.includes(record.wfStatus) || !can(user, 'customer', rule.grant)) return false;
      // Maker-checker: nobody acts as checker on a record they made.
      if (rule.checker && isMaker(user, record)) return false;
      if (name === 'pushback' && !can(user, 'customer', 'approve')) return false;
      // Recall is the maker's own: another user holding "return" uses pushback instead.
      if (name === 'recall' && !isMaker(user, record)) return false;
      if (name === 'reverse' && !canReverse(user, record)) return false;
      return true;
    })
    .map(([name]) => name);
}
