/*
 * The one place the frontend calls the backend. Every service goes through request(),
 * so error handling and the base path live here. Paths are relative (/api/...) and the
 * Vite dev proxy forwards them to the FastAPI backend.
 */
const BASE = '/api';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, headers, ...rest } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data);
  }
  return data;
}
