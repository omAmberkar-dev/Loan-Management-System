/*
 * The one place the frontend calls the backend. Every service goes through request(),
 * so error handling and the base path live here. Paths are relative (/api/...) and the
 * Vite dev proxy forwards them to the FastAPI backend.
 */
import type { ApiErrorBody } from '../types';
import { getBridgeEmail } from './bridge.ts';

const BASE = '/api';

export class ApiError extends Error {
  status: number;
  details: ApiErrorBody | null;

  constructor(message: string, status: number, details: ApiErrorBody | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
}

export async function request<T>(path: string, { method = 'GET', body, headers, ...rest }: RequestOptions = {}): Promise<T> {
  // In SAP bridge mode the user's SAP calls are made by the machine signed in to SAP Bridge with this email.
  const bridgeEmail = getBridgeEmail();
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(bridgeEmail ? { 'X-Bridge-User': bridgeEmail } : {}),
      ...(headers as Record<string, string> | undefined),
    },
    body: body ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const data: unknown = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const failure = data as ApiErrorBody | null;
    throw new ApiError(failure?.message || `Request failed (${res.status})`, res.status, failure);
  }
  return data as T;
}
