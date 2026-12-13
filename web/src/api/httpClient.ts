/**
 * The ONLY module that calls fetch(). Every service in src/api/services uses it.
 *
 * Responsibilities:
 *  - prefix paths with appConfig.apiBaseUrl
 *  - send cookies (credentials: 'include') for the planned HttpOnly session
 *  - map failures to ApiError, using the backend's unified error envelope
 *  - notify the auth layer on 401 so it can end an expired session
 */
import { appConfig } from '@/config/env';
import { ApiError, kindFromStatus, type ApiErrorDetail } from './errors';

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  /**
   * Set to false for calls where a 401 is an expected answer (login, session probe),
   * so the global "session expired" handler is not triggered.
   */
  notifyUnauthorized?: boolean;
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/** AuthProvider subscribes here; returns an unsubscribe function. */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = `${appConfig.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

interface ErrorEnvelope {
  error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
  detail?: unknown; // plain FastAPI errors, in case a route bypasses the unified handler
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal, notifyUnauthorized = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
      signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError('network', 'Cannot reach the FailureLens backend.');
  }

  const payload = await readJson(response);

  if (!response.ok) {
    // When FastAPI is down, the Vite dev proxy (or a reverse proxy) answers 5xx with an
    // empty/plain body. FastAPI's own 5xx always carries the JSON error envelope, so a
    // 5xx without a JSON object body means "backend unreachable".
    const proxyDown = response.status >= 500 && (payload === null || typeof payload !== 'object');
    if (proxyDown) throw new ApiError('network', 'Cannot reach the FailureLens backend.', { status: response.status });

    const envelope = (payload && typeof payload === 'object' ? payload : {}) as ErrorEnvelope;
    const kind = kindFromStatus(response.status);
    const message =
      envelope.error?.message ||
      (typeof envelope.detail === 'string' ? envelope.detail : '') ||
      `Request failed with status ${response.status}.`;
    const error = new ApiError(kind, message, {
      status: response.status,
      code: envelope.error?.code,
      details: envelope.error?.details,
    });
    if (kind === 'unauthorized' && notifyUnauthorized) unauthorizedListeners.forEach((l) => l());
    throw error;
  }

  return payload as T;
}
