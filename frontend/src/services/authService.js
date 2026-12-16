import { request } from '../utils/apiClient.js';

// Signs in with a user id and password. Resolves with { user: { username, name, roles } }.
export function login(username, password) {
  return request('/auth/login', { method: 'POST', body: { username, password } });
}
