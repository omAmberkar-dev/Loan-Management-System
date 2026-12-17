/*
 * The endpoint map: the OData service addresses and external API addresses the application uses, kept in SAP (table
 * ZFS_LMSW_T010). Admin only. Screens call only these functions; they go through utils/apiClient.ts to the backend.
 */
import { request } from '../utils/apiClient.ts';

export type EndpointKind = 'odata' | 'external' | 'other';

export interface Endpoint {
  endpointId: string;
  route: string;
  isActive: boolean;
  /* Read from the address text: a SAP path (/sap/...), an external URL (https://...) or neither. */
  kind: EndpointKind;
  /* SAP's ETag for the row: sent back with a change or a delete, so a row changed meanwhile is refused. */
  version: string;
}

/* An address the application needs that the map does not hold yet, with the address it would start from. */
export interface MissingEndpoint {
  endpointId: string;
  route: string;
  purpose: string;
}

export interface EndpointList {
  endpoints: Endpoint[];
  missing: MissingEndpoint[];
}

export const listEndpoints = (): Promise<EndpointList> => request<EndpointList>('/admin/endpoints', { cache: 'no-store' });

export const createEndpoint = (body: { endpointId: string; route: string; isActive: boolean }): Promise<Endpoint> =>
  request<Endpoint>('/admin/endpoints', { method: 'POST', body });

export const updateEndpoint = (endpointId: string, body: { route: string; isActive: boolean; version: string }): Promise<Endpoint> =>
  request<Endpoint>(`/admin/endpoints/${encodeURIComponent(endpointId)}`, { method: 'PATCH', body });

export const deleteEndpoint = (endpointId: string, version: string): Promise<void> =>
  request<void>(`/admin/endpoints/${encodeURIComponent(endpointId)}`, { method: 'DELETE', body: { version } });
