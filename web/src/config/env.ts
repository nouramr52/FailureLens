/**
 * Centralised runtime configuration. Every value comes from Vite env variables
 * (see web/.env.example). Nothing else in the app reads import.meta.env directly.
 */

export type DataMode = 'live' | 'demo';
export type AuthMode = 'required' | 'disabled';

function readEnum<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const appConfig = {
  /** Base URL for every FastAPI call. Default goes through the Vite dev proxy. */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1',
  /**
   * live: backend-backed sections call the API and show errors when it fails.
   * demo: every section shows the labelled demo scenario (no backend needed).
   */
  dataMode: readEnum<DataMode>(import.meta.env.VITE_DATA_MODE, ['live', 'demo'], 'live'),
  /**
   * required: private routes need a real backend session.
   * disabled: local development only, because the backend has no auth layer yet.
   */
  authMode: readEnum<AuthMode>(import.meta.env.VITE_AUTH_MODE, ['required', 'disabled'], 'required'),
} as const;
