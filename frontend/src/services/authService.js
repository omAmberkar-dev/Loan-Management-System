import { request } from '../utils/apiClient.js';


/* Sign-in goes to the backend, which checks hashed credentials and sets an HttpOnly session cookie. */
// A new security code: { captcha_id, image (a PNG data URL), expires_in (seconds) }.
export const getCaptcha = () => request('/auth/captcha', { cache: 'no-store' });
export const login = (username, password, captchaId, captcha) =>
  request('/auth/login', { method: 'POST', body: { username, password, captcha_id: captchaId, captcha } });
export const logout = () => request('/auth/logout', { method: 'POST' });
export const getSession = () => request('/auth/me');
export const getUsersAndRoles = () => request('/users');
