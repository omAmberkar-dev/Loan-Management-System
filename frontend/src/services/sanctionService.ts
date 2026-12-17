/*
 * Sanction data access. Screens call only these functions; they go through utils/apiClient.ts to the backend,
 * which calls SAP. R002 creates a sanction, R003 lists and approves them. The rules (validation beyond shape,
 * status change, maker-checker) live in SAP, not here.
 * Every function has a backend route. Create saves the row and submits it (SAP actions); Approve is SAP's approve action,
 * which makes the Facility; Edit and Push back run SAP's update and pushBack.
 */
import type { Sanction, SanctionDraft, SanctionFilter } from '../types/sanction.ts';
import { request } from '../utils/apiClient.ts';

export const listSanctions = (filter: Partial<SanctionFilter> = {}): Promise<Sanction[]> => {
  const query = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
  return request<{ sanctions: Sanction[] }>(`/sanctions${query ? `?${query}` : ''}`, { cache: 'no-store' }).then((r) => r.sanctions);
};

/* What SAP answers when the sanction row is saved: its sanction ID. The facility comes later, at approval. */
export interface SanctionCreated {
  sanctionId: string;
  companyCode: string;
  messages: string[];
}

/* R002: Create sanction saves a pending sanction in SAP (backend POST /api/sanctions) and returns its ID. */
export const createSanction = (draft: SanctionDraft): Promise<SanctionCreated> =>
  request<SanctionCreated>('/sanctions', { method: 'POST', body: draft });

/* SAP's answer to one approval: the facility SAP made for the sanction, settled (or already approved before). */
export interface SanctionApproved {
  sanctionId: string;
  companyCode: string;
  facilityNumber: string;
  activityCategory: string;
  alreadySettled: boolean;
}

/* R003: Approve creates the Facility in SAP and marks the sanction approved (backend POST /api/sanctions/actions/approve). */
export const approveSanctions = (sanctions: Pick<Sanction, 'sanctionId' | 'companyCode'>[]): Promise<SanctionApproved[]> =>
  request<{ results: SanctionApproved[] }>('/sanctions/actions/approve', {
    method: 'POST',
    body: { sanctions: sanctions.map(({ sanctionId, companyCode }) => ({ sanctionId, companyCode })) },
  }).then((r) => r.results);

/* Loads one sanction's fields for editing. */
export const getSanction = (sanctionId: string): Promise<SanctionDraft> =>
  request<SanctionDraft>(`/sanctions/${encodeURIComponent(sanctionId)}`, { cache: 'no-store' });

/* Saves the edited fields. SAP decides whether this user may edit this sanction now. */
export const updateSanction = (sanctionId: string, draft: SanctionDraft): Promise<Sanction> =>
  request<Sanction>(`/sanctions/${encodeURIComponent(sanctionId)}`, { method: 'PUT', body: draft });

/* Sends a sanction back to the maker with a reason. */
export const pushBackSanction = (sanctionId: string, remarks: string): Promise<Sanction> =>
  request<Sanction>(`/sanctions/${encodeURIComponent(sanctionId)}/actions/pushback`, { method: 'POST', body: { remarks } });
