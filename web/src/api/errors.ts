/**
 * Error types produced by the HTTP client. UI code switches on `kind` to choose
 * a message; it never inspects raw fetch errors.
 */

/** One entry of the backend's unified error envelope `{ error: { code, message, details } }`. */
export interface ApiErrorDetail {
  field?: string;
  message?: string;
  type?: string;
  [key: string]: unknown;
}

export type ApiErrorKind =
  | 'network' // backend unreachable (server down, proxy error, CORS, offline)
  | 'unauthorized' // 401 - no session or session expired
  | 'forbidden' // 403
  | 'not_found' // 404
  | 'validation' // 422 or 400 with field details
  | 'conflict' // 409
  | 'server' // 5xx
  | 'unavailable' // endpoint not implemented by the backend yet (see api/endpoints.ts)
  | 'invalid_response' // response body did not have the expected shape
  | 'unknown';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  /** Backend error code, e.g. VALIDATION_ERROR, NOT_FOUND, CROSS_PROJECT_REFERENCE. */
  readonly code?: string;
  readonly details: ApiErrorDetail[];

  constructor(
    kind: ApiErrorKind,
    message: string,
    options: { status?: number; code?: string; details?: ApiErrorDetail[] } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = options.status;
    this.code = options.code;
    this.details = options.details ?? [];
  }
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
}

/** Human-readable message for any thrown value; used by ErrorState. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case 'network':
        return 'Cannot reach the FailureLens backend. Check that the API server is running and try again.';
      case 'unauthorized':
        return 'Your session has expired. Please sign in again.';
      case 'forbidden':
        return 'You do not have permission to view this record.';
      case 'not_found':
        return 'This record was not found, or you do not have access to it.';
      default:
        return error.message;
    }
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred.';
}
