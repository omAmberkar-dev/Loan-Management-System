import type { CaptchaChallenge, LoginResponse } from '../types';
import { request } from '../utils/apiClient';

// A new security code: the picture (a PNG data URL), its id, and how many seconds it stays valid.
export function getCaptcha(): Promise<CaptchaChallenge> {
  return request<CaptchaChallenge>('/auth/captcha', { cache: 'no-store' });
}

// Signs in with a user id, password and the security code as read from the picture.
export function login(username: string, password: string, captchaId: string, captcha: string): Promise<LoginResponse> {
  return request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { username, password, captcha_id: captchaId, captcha },
  });
}
