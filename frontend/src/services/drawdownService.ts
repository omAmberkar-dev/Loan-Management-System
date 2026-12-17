/*
 * Drawdown data access. Screens call only these functions; they go through utils/apiClient.ts to the backend, which
 * calls SAP. Every function has a backend route: create submits the row, approve runs SAP's approve action (which
 * makes the loan), edit and push back run SAP's update and pushBack. The rules (status, maker-checker) live in SAP.
 */
import type { Drawdown, DrawdownDraft, DrawdownFilter } from '../types/drawdown.ts';
import { request } from '../utils/apiClient.ts';

export const listDrawdowns = (filter: Partial<DrawdownFilter> = {}): Promise<Drawdown[]> => {
  const query = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
  return request<{ drawdowns: Drawdown[] }>(`/drawdowns${query ? `?${query}` : ''}`, { cache: 'no-store' }).then((r) => r.drawdowns);
};

export interface DrawdownCreated {
  drawdownId: string;
  companyCode: string;
}

/* The maker's save: a pending drawdown in SAP. */
export const createDrawdown = (draft: DrawdownDraft): Promise<DrawdownCreated> =>
  request<DrawdownCreated>('/drawdowns', { method: 'POST', body: draft });

export interface DrawdownApproved {
  drawdownId: string;
  companyCode: string;
  loanNumber: string;
}

/* The checker's approval: SAP creates the loan and the drawdown is marked approved. */
export const approveDrawdowns = (drawdowns: Pick<Drawdown, 'drawdownId' | 'companyCode'>[]): Promise<DrawdownApproved[]> =>
  request<{ results: DrawdownApproved[] }>('/drawdowns/actions/approve', {
    method: 'POST',
    body: { drawdowns: drawdowns.map(({ drawdownId, companyCode }) => ({ drawdownId, companyCode })) },
  }).then((r) => r.results);

export const getDrawdown = (drawdownId: string): Promise<DrawdownDraft> =>
  request<DrawdownDraft>(`/drawdowns/${encodeURIComponent(drawdownId)}`, { cache: 'no-store' });

export const updateDrawdown = (drawdownId: string, draft: DrawdownDraft): Promise<Drawdown> =>
  request<Drawdown>(`/drawdowns/${encodeURIComponent(drawdownId)}`, { method: 'PUT', body: draft });

export const pushBackDrawdown = (drawdownId: string, remarks: string): Promise<Drawdown> =>
  request<Drawdown>(`/drawdowns/${encodeURIComponent(drawdownId)}/actions/pushback`, { method: 'POST', body: { remarks } });
