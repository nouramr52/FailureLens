/**
 * Sanitises the ?next= parameter used to return users to the page they requested.
 * Only same-app relative paths are allowed, so a crafted link cannot redirect to
 * another site after sign-in (open-redirect protection).
 */
export const DEFAULT_AFTER_LOGIN = '/dashboard';

export function safeRedirectPath(next: string | null | undefined): string {
  if (!next) return DEFAULT_AFTER_LOGIN;
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return DEFAULT_AFTER_LOGIN;
  if (/^\/(login|signup|forgot-password)\b/.test(next)) return DEFAULT_AFTER_LOGIN;
  return next;
}
