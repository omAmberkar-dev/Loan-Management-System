/*
 * Sanction data access. Screens call only these functions; they go through utils/apiClient.ts to the backend,
 * which calls SAP. R002 creates a sanction, R003 lists and approves them. The rules (validation beyond shape,
 * status change, maker-checker) live in SAP, not here.
 * The backend routes below are the planned shape. They do not exist until the OData service is published.
 */
import type { Sanction, SanctionDraft, SanctionFilter } from '../types/sanction.ts';
import { request } from '../utils/apiClient.ts';

export const listSanctions = (filter: Partial<SanctionFilter> = {}): Promise<Sanction[]> => {
  const query = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
  return request<{ sanctions: Sanction[] }>(`/sanctions${query ? `?${query}` : ''}`, { cache: 'no-store' }).then((r) => r.sanctions);
};

/* R002: creates a sanction in SAP and returns its ID. */
export const createSanction = (draft: SanctionDraft): Promise<Sanction> =>
  request<Sanction>('/sanctions', { method: 'POST', body: draft });

/* R003: approves one or more sanctions. SAP checks the maker-checker rule. */
export const approveSanctions = (sanctionIds: string[]): Promise<Sanction[]> =>
  request<{ sanctions: Sanction[] }>('/sanctions/actions/approve', { method: 'POST', body: { sanctionIds } }).then((r) => r.sanctions);

/* Loads one sanction's fields for editing. */
export const getSanction = (sanctionId: string): Promise<SanctionDraft> =>
  request<SanctionDraft>(`/sanctions/${encodeURIComponent(sanctionId)}`, { cache: 'no-store' });

/* Saves the edited fields. SAP decides whether this user may edit this sanction now. */
export const updateSanction = (sanctionId: string, draft: SanctionDraft): Promise<Sanction> =>
  request<Sanction>(`/sanctions/${encodeURIComponent(sanctionId)}`, { method: 'PUT', body: draft });

/* Sends a sanction back to the maker with a reason. */
export const pushBackSanction = (sanctionId: string, remarks: string): Promise<Sanction> =>
  request<Sanction>(`/sanctions/${encodeURIComponent(sanctionId)}/actions/pushback`, { method: 'POST', body: { remarks } });
