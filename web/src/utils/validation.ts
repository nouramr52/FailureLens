/**
 * Form validation rules shared by Login, Signup and Forgot Password.
 * Pure functions so they are easy to unit test (src/utils/validation.test.ts).
 */

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

// Pragmatic email check: something@something.tld, no spaces. The backend stays the authority.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return 'Email address is required.';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'Enter a valid email address, like name@company.com.';
  return undefined;
}

export const PASSWORD_MIN_LENGTH = 8;

export interface PasswordStrength {
  /** 0 (empty) to 4 (strong). */
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong' | '';
  checks: { id: string; label: string; met: boolean }[];
}

export function getPasswordStrength(password: string): PasswordStrength {
  const checks = [
    { id: 'length', label: `At least ${PASSWORD_MIN_LENGTH} characters`, met: password.length >= PASSWORD_MIN_LENGTH },
    { id: 'case', label: 'Upper and lower case letters', met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { id: 'number', label: 'At least one number', met: /\d/.test(password) },
    { id: 'symbol', label: 'At least one symbol', met: /[^A-Za-z0-9]/.test(password) },
  ];
  if (!password) return { score: 0, label: '', checks };
  if (password.length < PASSWORD_MIN_LENGTH) return { score: 1, label: 'Too short', checks };

  let points = checks.filter((c) => c.met).length; // 1..4 (length is met here)
  if (password.length >= 14 && points >= 3) points = 4;
  const score = Math.max(1, Math.min(4, points)) as PasswordStrength['score'];
  const label = (['', 'Weak', 'Fair', 'Good', 'Strong'] as const)[score];
  return { score, label, checks };
}

export function validateNewPassword(password: string): string | undefined {
  if (!password) return 'Password is required.';
  const { checks } = getPasswordStrength(password);
  const required = checks.filter((c) => c.id !== 'symbol');
  const missing = required.find((c) => !c.met);
  if (missing) return `Password must have: ${missing.label.toLowerCase()}.`;
  return undefined;
}

export interface LoginValues {
  email: string;
  password: string;
}

export function validateLogin(values: LoginValues): FieldErrors<keyof LoginValues> {
  const errors: FieldErrors<keyof LoginValues> = {};
  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;
  if (!values.password) errors.password = 'Password is required.';
  return errors;
}

export interface SignupValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateSignup(values: SignupValues): FieldErrors<keyof SignupValues> {
  const errors: FieldErrors<keyof SignupValues> = {};
  const name = values.fullName.trim();
  if (!name) errors.fullName = 'Full name is required.';
  else if (name.length < 2) errors.fullName = 'Full name must be at least 2 characters.';
  else if (name.length > 100) errors.fullName = 'Full name must be 100 characters or fewer.';

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  const passwordError = validateNewPassword(values.password);
  if (passwordError) errors.password = passwordError;

  if (!values.confirmPassword) errors.confirmPassword = 'Please confirm your password.';
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}

export const hasErrors = (errors: Record<string, string | undefined>) => Object.values(errors).some(Boolean);
