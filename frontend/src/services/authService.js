import { request } from '../utils/apiClient.js';

// A new security code: { captcha_id, image (a PNG data URL), expires_in (seconds) }.
export function getCaptcha() {
  return request('/auth/captcha', { cache: 'no-store' });
}

// Signs in with a user id, password and the security code as read from the picture.
// Resolves with { user: { username, name, roles } }.
export function login(username, password, captchaId, captcha) {
  return request('/auth/login', {
    method: 'POST',
    body: { username, password, captcha_id: captchaId, captcha },
  });
}
