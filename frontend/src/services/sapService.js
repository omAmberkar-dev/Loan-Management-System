import { request } from '../utils/apiClient.js';

// { mode, reachable, reason }: can the backend reach SAP by its configured road right now. Makes a real probe.
export function getConnection() {
  return request('/sap/connection', { cache: 'no-store' });
}

// { mode, connected }: the SAP connection mode, and in bridge mode whether this email's SAP Bridge is connected.
export function getBridgeStatus(email) {
  return request(`/sap/bridge-status?email=${encodeURIComponent(email || '')}`, { cache: 'no-store' });
}
