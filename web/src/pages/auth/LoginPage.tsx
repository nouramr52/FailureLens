import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { Checkbox, FormAlert, PasswordField, TextField } from '@/components/ui/FormFields';
import { FrontendOnlyNotice } from '@/components/feedback/StateViews';
import { useAuth } from '@/auth/useAuth';
import { getRememberedEmail } from '@/auth/rememberedEmail';
import { useValidatedForm } from '@/hooks/useValidatedForm';
import { ApiError, describeError } from '@/api/errors';
import { safeRedirectPath } from '@/utils/redirect';
import { validateLogin, type LoginValues } from '@/utils/validation';

/**
 * Login form. Errors appear when a field is left or after a submit attempt; the
 * submit button stays disabled until the form is valid.
 *
 * Sign-in itself goes through AuthContext.login (POST /auth/login → GET /users/me,
 * the contract proposed in the architecture document). Today's backend does not
 * implement it, so a valid form ends with a labelled "frontend only" notice and the
 * user stays signed out — nothing is simulated.
 */
export function LoginPage() {
  const { status, login, sessionExpired, probeError } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const redirectTo = safeRedirectPath(next);

  const form = useValidatedForm<LoginValues>({ email: getRememberedEmail(), password: '' }, validateLogin);
  const [remember, setRemember] = useState(() => Boolean(getRememberedEmail()));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [backendMissing, setBackendMissing] = useState<string | null>(null);
  const [ssoNotice, setSsoNotice] = useState(false);
  const inFlight = useRef(false); // guards against double submit before React re-renders

  if (status === 'authenticated') return <Navigate to={redirectTo} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    form.markSubmitted();
    setFormError(null);
    setBackendMissing(null);
    if (!form.isValid) return;

    inFlight.current = true;
    setSubmitting(true);
    try {
      await login(form.values.email, form.values.password, remember);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      // Clear the password after a failed attempt; keep the email.
      form.setField('password', '');
      if (error instanceof ApiError && error.kind === 'unavailable') setBackendMissing(describeError(error));
      else setFormError(error instanceof ApiError && error.kind === 'unauthorized' ? 'Incorrect email or password.' : describeError(error));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const reason = params.get('reason');
  const returning = next && redirectTo === next;

  return (
    <AuthLayout
      title="Sign in to FailureLens"
      subtitle={
        returning ? (
          <>
            Returning to <code className="font-mono">{redirectTo}</code>
          </>
        ) : (
          'AI-Driven Software Reliability & Release Intelligence'
        )
      }
    >
      <div className="space-y-3">
        {(sessionExpired || reason === 'expired') && <FormAlert tone="warning">Your session has expired. Please sign in again.</FormAlert>}
        {probeError && !formError && !backendMissing && <FormAlert tone="info">{describeError(probeError)}</FormAlert>}
        {formError && <FormAlert tone="error">{formError}</FormAlert>}
        {backendMissing && (
          <FrontendOnlyNotice title="Details passed validation">
            {backendMissing} You are <strong>not</strong> signed in.
          </FrontendOnlyNotice>
        )}
      </div>

      <form noValidate onSubmit={onSubmit} className="mt-4 space-y-5" aria-label="Sign in">
        <TextField label="Work Email" type="email" autoComplete="email" placeholder="name@company.com" required {...form.bind('email')} />
        <PasswordField label="Password" autoComplete="current-password" required {...form.bind('password')} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox label="Remember my email" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <Link to="/forgot-password" className="text-[13px] font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={submitting} disabled={!form.isValid} aria-describedby={form.isValid ? undefined : 'login-hint'}>
          {submitting ? 'Signing in…' : 'Sign In & Continue'}
        </Button>
        {!form.isValid && (
          <p id="login-hint" className="-mt-3 text-center text-xs text-on-surface-muted">
            Complete both fields to continue.
          </p>
        )}
      </form>

      <div className="mt-6 space-y-3 border-t border-outline-variant pt-5 text-center text-[13px]">
        <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setSsoNotice(true)}>
          Continue with Enterprise SSO
        </button>
        {ssoNotice && <FormAlert tone="info">Enterprise SSO is not available: the backend has no SSO integration yet.</FormAlert>}
        <p className="text-on-surface-muted">
          New to FailureLens?{' '}
          <Link to="/signup" className="font-semibold text-primary hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
