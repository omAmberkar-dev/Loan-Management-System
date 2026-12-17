// Shapes shared across the app. They mirror the backend's response models (backend/app/schemas).

export type Theme = 'light' | 'dark';

/** The signed-in user, as the backend returns it. The session itself is an HttpOnly cookie, never kept in the browser. */
export interface SessionUser {
  username: string;
  name: string;
  role: string;
  roleLabel: string;
  /** `area:action` strings, e.g. `customer:view`. `*` matches anything. */
  grants: string[];
  validFrom?: string | null;
  validTo?: string | null;
}

export interface RoleSummary {
  role: string;
  label: string;
  grants: string[];
}

/** GET /api/users */
export interface UsersAndRoles {
  users: SessionUser[];
  roles: RoleSummary[];
}

/** POST /api/auth/login and GET /api/auth/me */
export interface LoginResponse {
  user: SessionUser;
}

/** A security code: the picture (a PNG data URL) and how long it stays valid. The answer never leaves the server. */
export interface CaptchaChallenge {
  captcha_id: string;
  image: string;
  expires_in: number;
}

export type SapConnectionMode = 'direct' | 'relay' | 'bridge';

/** GET /api/sap/connection */
export interface SapConnection {
  mode: SapConnectionMode;
  reachable: boolean;
  reason: string | null;
}

/** GET /api/sap/bridge-status. `connected` is null outside bridge mode. */
export interface BridgeStatus {
  mode: SapConnectionMode;
  connected: boolean | null;
}

/** The JSON body of an error from the backend. */
export interface ApiErrorBody {
  message?: string;
  details?: { field?: string; code?: string; [key: string]: unknown } | null;
}

export * from './customer';
export * from './sanction';
export * from './drawdown';
