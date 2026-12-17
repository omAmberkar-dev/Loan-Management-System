/*
 * What the customer screens show for a workflow: status names, colours and the buttons' labels.
 *
 * The rules are NOT here. Which statuses move where, who may approve and the maker-checker check all belong to SAP
 * (shared workflow class, ARCHITECTURE section 6). The backend returns each customer with the `allowedActions` this
 * user may take and `canEdit`; a screen shows only those.
 */
import type { WorkflowAction, WorkflowStatus } from '../types/customer.ts';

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

/* How a button looks and whether it asks for a remark first (SAP requires one for these actions). */
export interface ActionLabel {
  label: string;
  remark?: boolean;
}

export const ACTIONS: Record<WorkflowAction, ActionLabel> = {
  submit: { label: 'Submit' },
  recall: { label: 'Recall' },
  approve: { label: 'Approve' },
  pushback: { label: 'Return', remark: true },
  reject: { label: 'Reject', remark: true },
  reverse: { label: 'Reverse', remark: true },
};
