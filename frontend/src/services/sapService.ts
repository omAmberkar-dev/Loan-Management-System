import type { BridgeStatus, SapConnection } from '../types';
import { request } from '../utils/apiClient';

// Can the backend reach SAP by its configured road right now. Makes a real probe.
export function getConnection(): Promise<SapConnection> {
  return request<SapConnection>('/sap/connection', { cache: 'no-store' });
}

// The SAP connection mode, and in bridge mode whether this email's SAP Bridge is connected.
export function getBridgeStatus(email: string): Promise<BridgeStatus> {
  return request<BridgeStatus>(`/sap/bridge-status?email=${encodeURIComponent(email || '')}`, { cache: 'no-store' });
}
