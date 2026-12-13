/**
 * "Remember me" stores ONLY the email address, so the login form can be pre-filled.
 * Passwords and session tokens are never written to localStorage/sessionStorage:
 * the session itself is the backend's HttpOnly cookie (architecture decision 7).
 */
const KEY = 'failurelens.rememberedEmail';

export function getRememberedEmail(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function setRememberedEmail(email: string | null): void {
  try {
    if (email) localStorage.setItem(KEY, email);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable (private mode) — remembering is optional */
  }
}
