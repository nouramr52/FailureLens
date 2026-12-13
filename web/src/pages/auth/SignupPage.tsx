import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { FormAlert, PasswordField, PasswordStrengthMeter, TextField } from '@/components/ui/FormFields';
import { FrontendOnlyNotice } from '@/components/feedback/StateViews';
import { signup } from '@/api/services/authService';
import { ApiError, describeError } from '@/api/errors';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { validateSignup, type SignupValues } from '@/utils/validation';

const EMPTY: SignupValues = { fullName: '', email: '', password: '', confirmPassword: '' };

/**
 * Signup form with full client-side validation: required fields, email format,
 * password rules + strength meter, confirmation match, show/hide password, disabled
 * submit while invalid, loading state and duplicate-submit guard.
 *
 * The backend has no registration endpoint yet. A valid submission therefore ends in a
 * clearly labelled FRONTEND ONLY state that says no account was created. When the
 * backend adds the endpoint, implement authService.signup(); the success state below
 * is already wired and the form logic does not need to change.
 */
export function SignupPage() {
  const form = useValidatedForm<SignupValues>(EMPTY, validateSignup, ['confirmPassword']);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [validatedOnly, setValidatedOnly] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const inFlight = useRef(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    form.markSubmitted();
    setFormError(null);
    setValidatedOnly(null);
    if (!form.isValid) return;

    inFlight.current = true;
    setSubmitting(true);
    try {
      await signup({ full_name: form.values.fullName.trim(), email: form.values.email.trim(), password: form.values.password });
      setSuccess(true);
      form.reset();
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'unavailable') {
        setValidatedOnly(describeError(error));
        // Do not keep passwords around after the attempt.
        form.reset({ ...form.values, password: '', confirmPassword: '' });
      } else {
        setFormError(describeError(error));
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <AuthLayout title="Account created">
        <FormAlert tone="success">Your account was created. You can now sign in.</FormAlert>
        <Link to="/login" className="mt-4 block text-center text-[13px] font-semibold text-primary hover:underline">
          Go to sign in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Join your team's FailureLens workspace">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      {validatedOnly && (
        <FrontendOnlyNotice title="Details passed validation">
          {validatedOnly} <strong>No account was created.</strong>
        </FrontendOnlyNotice>
      )}
      <form noValidate onSubmit={onSubmit} className="mt-4 space-y-5" aria-label="Create account">
        <TextField label="Full Name" autoComplete="name" required {...form.bind('fullName')} />
        <TextField label="Work Email" type="email" autoComplete="email" placeholder="name@company.com" required {...form.bind('email')} />
        <PasswordField label="Password" autoComplete="new-password" required {...form.bind('password')}>
          <PasswordStrengthMeter password={form.values.password} />
        </PasswordField>
        <PasswordField label="Confirm Password" autoComplete="new-password" required {...form.bind('confirmPassword')} />
        <Button type="submit" className="w-full" loading={submitting} disabled={!form.isValid} aria-describedby={form.isValid ? undefined : 'signup-hint'}>
          {submitting ? 'Creating account…' : 'Create Account'}
        </Button>
        {!form.isValid && (
          <p id="signup-hint" className="-mt-3 text-center text-xs text-on-surface-muted">
            Complete every field correctly to enable account creation.
          </p>
        )}
      </form>
      <p className="mt-6 border-t border-outline-variant pt-5 text-center text-[13px] text-on-surface-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
