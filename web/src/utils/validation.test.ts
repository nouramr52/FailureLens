import { describe, expect, it } from 'vitest';
import { getPasswordStrength, validateEmail, validateLogin, validateSignup } from './validation';
import { safeRedirectPath } from './redirect';

describe('validateEmail', () => {
  it('requires a value', () => expect(validateEmail('  ')).toMatch(/required/));
  it.each(['maya', 'maya@', 'maya@bad', 'a b@c.io'])('rejects %s', (v) => expect(validateEmail(v)).toMatch(/valid email/));
  it('accepts a normal address', () => expect(validateEmail('maya.lin@failurelens.dev')).toBeUndefined());
});

describe('validateLogin', () => {
  it('reports both missing fields', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Email address is required.',
      password: 'Password is required.',
    });
  });
});

describe('password strength', () => {
  it('is empty for no password', () => expect(getPasswordStrength('').score).toBe(0));
  it('flags short passwords', () => expect(getPasswordStrength('Ab1').label).toBe('Too short'));
  it('rates a mixed password as strong', () => expect(getPasswordStrength('Sturdy-Passw0rd!').label).toBe('Strong'));
});

describe('validateSignup', () => {
  const valid = { fullName: 'Maya Lin', email: 'maya@failurelens.dev', password: 'Checkout2026', confirmPassword: 'Checkout2026' };
  it('accepts valid input', () => expect(validateSignup(valid)).toEqual({}));
  it('requires every field', () => {
    const errors = validateSignup({ fullName: '', email: '', password: '', confirmPassword: '' });
    expect(Object.keys(errors).sort()).toEqual(['confirmPassword', 'email', 'fullName', 'password']);
  });
  it('rejects weak passwords', () => expect(validateSignup({ ...valid, password: 'alllowercase1', confirmPassword: 'alllowercase1' }).password).toMatch(/upper and lower/));
  it('detects mismatched confirmation', () => expect(validateSignup({ ...valid, confirmPassword: 'Checkout2027' }).confirmPassword).toBe('Passwords do not match.'));
});

describe('safeRedirectPath', () => {
  it('keeps in-app paths', () => expect(safeRedirectPath('/analysis/ANL-4092?x=1')).toBe('/analysis/ANL-4092?x=1'));
  it.each(['https://evil.example', '//evil.example', '/\\evil', '/login', null])('falls back for %s', (v) =>
    expect(safeRedirectPath(v)).toBe('/dashboard'),
  );
});
