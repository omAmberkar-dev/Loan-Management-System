import { request } from '../utils/apiClient';

export function getHealth(): Promise<{ status: string }> {
  return request<{ status: string }>('/health');
}
