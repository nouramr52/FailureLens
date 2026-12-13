/**
 * Authentication calls.
 *
 * IMPORTANT: the current backend (backend/app/main.py) has NO authentication.
 * The paths below follow the architecture document's planned design:
 *   - POST /auth/login   sets an HttpOnly session cookie   (status: proposed)
 *   - GET  /users/me     returns the signed-in user        (status: proposed)
 * Signup, logout and forgot-password have no defined endpoint (status: missing).
 *
 * Until the backend implements them, these calls fail with kind 'unavailable' and the
 * UI says so. Nothing here ever fakes a successful sign-in.
 * Passwords are sent only in the request body and are never stored by the frontend.
 */
import { ApiError } from '../errors';
import { request } from '../httpClient';
import { ENDPOINTS } from '../endpoints';
import type { CurrentUser } from '../types';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  full_name: string;
  email: string;
  password: string;
}

/** A 404/405 on an auth route means "the backend has not implemented this yet". */
function asUnavailable(error: unknown, endpointLabel: string): never {
  if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
    throw new ApiError('unavailable', `The backend does not implement ${endpointLabel} yet. Sign-in is not possible until it does.`, {
      status: error.status,
    });
  }
  throw error;
}

function assertUser(value: unknown): CurrentUser {
  if (value && typeof value === 'object' && typeof (value as CurrentUser).email === 'string') {
    return value as CurrentUser;
  }
  throw new ApiError('invalid_response', 'The backend returned an unexpected user record.');
}

/** GET /users/me — resolves the user, or throws ApiError(kind 'unauthorized') when not signed in. */
export async function fetchCurrentUser(): Promise<CurrentUser> {
  try {
    return assertUser(await request<unknown>(ENDPOINTS.currentUser.path, { notifyUnauthorized: false }));
  } catch (error) {
    return asUnavailable(error, `GET ${ENDPOINTS.currentUser.path}`);
  }
}

/**
 * POST /auth/login, then GET /users/me to confirm the session cookie actually works.
 * A 401 from login means wrong email or password.
 */
export async function login(credentials: LoginRequest): Promise<CurrentUser> {
  try {
    await request<unknown>(ENDPOINTS.authLogin.path, {
      method: 'POST',
      body: credentials,
      notifyUnauthorized: false,
    });
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') {
      throw new ApiError('unauthorized', 'Incorrect email or password.', { status: 401, code: error.code });
    }
    return asUnavailable(error, `POST ${ENDPOINTS.authLogin.path}`);
  }
  return fetchCurrentUser();
}

/** Signup is not defined by the backend or the architecture document yet. No request is sent. */
export async function signup(_payload: SignupRequest): Promise<never> {
  throw new ApiError(
    'unavailable',
    'Account registration is not available: the FailureLens backend has no signup endpoint yet. Ask your project administrator for an account.',
  );
}

/** Password reset is not defined by the backend yet. No request is sent. */
export async function requestPasswordReset(_email: string): Promise<never> {
  throw new ApiError('unavailable', 'Password reset is not available yet: the backend has no password-reset endpoint.');
}

/**
 * Logout endpoint is not defined yet. The client clears its own session state; the
 * HttpOnly cookie can only be invalidated by the backend once it adds a logout route.
 */
export async function logout(): Promise<void> {
  if (ENDPOINTS.authLogout.status === 'missing') return;
  await request<unknown>(ENDPOINTS.authLogout.path, { method: 'POST', notifyUnauthorized: false });
}
