import { request } from '../utils/apiClient.js';


/* Sign-in goes to the backend, which checks hashed credentials and sets an HttpOnly session cookie. */
export const login = (username, password) => request('/auth/login', { method: 'POST', body: { username, password } });
export const logout = () => request('/auth/logout', { method: 'POST' });
export const getSession = () => request('/auth/me');
export const getUsersAndRoles = () => request('/users');
