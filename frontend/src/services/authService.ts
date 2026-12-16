import type { CaptchaChallenge, LoginResponse, UsersAndRoles } from '../types';
import { request } from '../utils/apiClient';

/* Sign-in goes to the backend, which checks hashed credentials and sets an HttpOnly session cookie. */

// A new security code: the picture (a PNG data URL), its id, and how many seconds it stays valid.
export const getCaptcha = (): Promise<CaptchaChallenge> => request<CaptchaChallenge>('/auth/captcha', { cache: 'no-store' });

// Signs in with a user id, password and the security code as read from the picture.
export const login = (username: string, password: string, captchaId: string, captcha: string): Promise<LoginResponse> =>
  request<LoginResponse>('/auth/login', { method: 'POST', body: { username, password, captcha_id: captchaId, captcha } });

export const logout = (): Promise<{ ok: boolean }> => request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
export const getSession = (): Promise<LoginResponse> => request<LoginResponse>('/auth/me');
export const getUsersAndRoles = (): Promise<UsersAndRoles> => request<UsersAndRoles>('/users');
