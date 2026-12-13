/**
 * Session state for the whole app.
 *
 * status:
 *   checking      - probing GET /users/me on first load
 *   authenticated - backend confirmed a session (or auth is disabled for local dev)
 *   anonymous     - no session; private routes redirect to /login
 *
 * Expired sessions: any API call that returns 401 triggers httpClient's
 * onUnauthorized listener; we drop the user, clear cached data, and the route
 * guard sends the user to /login?next=<current page>&reason=expired.
 */
import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { appConfig } from '@/config/env';
import { ApiError } from '@/api/errors';
import { onUnauthorized } from '@/api/httpClient';
import * as authService from '@/api/services/authService';
import type { CurrentUser } from '@/api/types';
import { setRememberedEmail } from './rememberedEmail';

export type AuthStatus = 'checking' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUser | null;
  /** True when VITE_AUTH_MODE=disabled (local development without a backend auth layer). */
  authDisabled: boolean;
  /** True after a 401 ended an active session. Cleared on the next successful login. */
  sessionExpired: boolean;
  /** Why the initial session probe could not reach a usable auth backend, if it failed. */
  probeError: ApiError | null;
  login: (email: string, password: string, rememberEmail: boolean) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const authDisabled = appConfig.authMode === 'disabled';
  const [status, setStatus] = useState<AuthStatus>(authDisabled ? 'authenticated' : 'checking');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [probeError, setProbeError] = useState<ApiError | null>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  // Initial session probe: is there already a valid cookie session?
  useEffect(() => {
    if (authDisabled) return;
    let cancelled = false;
    authService
      .fetchCurrentUser()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        // 401 is the normal "not signed in" answer; anything else is worth showing on the login page.
        if (error instanceof ApiError && error.kind !== 'unauthorized') setProbeError(error);
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, [authDisabled]);

  // Session expiry: a 401 from any data request ends the session.
  useEffect(() => {
    if (authDisabled) return;
    return onUnauthorized(() => {
      if (statusRef.current === 'authenticated') setSessionExpired(true);
      setUser(null);
      setStatus('anonymous');
      queryClient.clear();
    });
  }, [authDisabled, queryClient]);

  const login = useCallback(
    async (email: string, password: string, rememberEmail: boolean) => {
      const me = await authService.login({ email: email.trim(), password });
      setRememberedEmail(rememberEmail ? email.trim() : null);
      setUser(me);
      setSessionExpired(false);
      setProbeError(null);
      setStatus('authenticated');
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      // Always clear client state, even if the server call fails.
      setUser(null);
      setSessionExpired(false);
      queryClient.clear();
      try {
        sessionStorage.clear();
      } catch {
        /* ignore */
      }
      setStatus(authDisabled ? 'authenticated' : 'anonymous');
    }
  }, [authDisabled, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, authDisabled, sessionExpired, probeError, login, logout }),
    [status, user, authDisabled, sessionExpired, probeError, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
