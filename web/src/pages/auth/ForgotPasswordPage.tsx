import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { FormAlert, TextField } from '@/components/ui/FormFields';
import { FrontendOnlyNotice } from '@/components/feedback/StateViews';
import { requestPasswordReset } from '@/api/services/authService';
import { ApiError, describeError } from '@/api/errors';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { validateEmail } from '@/utils/validation';

const validate = (v: { email: string }) => ({ email: validateEmail(v.email) });

/** Forgot-password form. The backend has no reset endpoint yet; the page says so honestly. */
export function ForgotPasswordPage() {
  const form = useValidatedForm({ email: '' }, validate);
  const [formError, setFormError] = useState<string | null>(null);
  const [validatedOnly, setValidatedOnly] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    form.markSubmitted();
    setFormError(null);
    setValidatedOnly(null);
    if (!form.isValid) return;
    setSubmitting(true);
    try {
      await requestPasswordReset(form.values.email.trim());
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'unavailable') setValidatedOnly(describeError(err));
      else setFormError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your work email to receive a reset link">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      {validatedOnly && (
        <FrontendOnlyNotice title="Email passed validation">
          {validatedOnly} <strong>No email was sent.</strong>
        </FrontendOnlyNotice>
      )}
      <form noValidate onSubmit={onSubmit} className="mt-4 space-y-5" aria-label="Reset password">
        <TextField label="Work Email" type="email" autoComplete="email" placeholder="name@company.com" required {...form.bind('email')} />
        <Button type="submit" className="w-full" loading={submitting} disabled={!form.isValid}>
          Send Reset Link
        </Button>
      </form>
      <Link to="/login" className="mt-6 block text-center text-[13px] font-semibold text-primary hover:underline">
        Back to sign in
      </Link>
    </AuthLayout>
  );
}
