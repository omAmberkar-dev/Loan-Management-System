import { request } from '../utils/apiClient.js';

export function getHealth() {
  return request('/health');
}
