/**
 * Authentication flows with auth REQUIRED and LIVE data (the production configuration).
 * The backend is replaced by a fetch mock that follows the proposed auth contract.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch, ok, renderApp, status } from '@/test/helpers';

vi.mock('@/config/env', () => ({ appConfig: { apiBaseUrl: '/api/v1', dataMode: 'live', authMode: 'required' } }));

afterEach(() => vi.unstubAllGlobals());

const user = { id: 'u1', email: 'maya.lin@failurelens.dev', full_name: 'Maya Lin', role: 'Staff SRE' };
const signedOut = status(401, 'Not authenticated', 'UNAUTHORIZED');
const emptyLists = {
  'GET /projects': ok([]),
  'GET /analyses': ok([]),
  'GET /risk_predictions': ok([]),
  'GET /experiment_runs': ok([]),
  'GET /health': ok({ status: 'ok', database: 'connected' }),
};

async function fillLogin(email: string, password: string) {
  const u = userEvent.setup();
  await u.type(screen.getByLabelText('Work Email'), email);
  await u.type(screen.getByLabelText('Password'), password);
  await u.click(screen.getByRole('button', { name: /sign in & continue/i }));
  return u;
}

describe('protected routes', () => {
  it('redirects an unauthenticated visitor to login and remembers the requested page', async () => {
    mockFetch({ 'GET /users/me': signedOut });
    const { router } = renderApp('/analysis/ANL-4092/risk');
    expect(await screen.findByRole('heading', { name: 'Sign in to FailureLens' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toContain(encodeURIComponent('/analysis/ANL-4092/risk'));
    expect(screen.getByText('/analysis/ANL-4092/risk')).toBeInTheDocument();
  });

  it('lets a user with a valid session straight in', async () => {
    mockFetch({ 'GET /users/me': ok(user), ...emptyLists });
    renderApp('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Engineering Reliability Dashboard' })).toBeInTheDocument();
    expect(screen.getByLabelText('Signed in as Maya Lin')).toBeInTheDocument();
  });
});

describe('login', () => {
  it('validates required fields and email format without calling the backend', async () => {
    const { calls } = mockFetch({ 'GET /users/me': signedOut });
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in to FailureLens' });
    const u = userEvent.setup();
    const submit = screen.getByRole('button', { name: /sign in & continue/i });
    // Submit stays disabled while the form is invalid; errors appear when a field is left.
    expect(submit).toBeDisabled();
    await u.click(screen.getByLabelText('Work Email'));
    await u.click(screen.getByLabelText('Password'));
    await u.tab();
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Work Email'), 'maya@bad');
    expect(screen.getByText(/enter a valid email/i)).toBeInTheDocument();
    await u.type(screen.getByLabelText('Password'), 'anything');
    expect(submit).toBeDisabled();
    await u.clear(screen.getByLabelText('Work Email'));
    await u.type(screen.getByLabelText('Work Email'), 'maya@company.com');
    expect(submit).toBeEnabled();
    expect(calls.some((c) => c.path === '/auth/login')).toBe(false);
  });

  it('shows a clear message for incorrect credentials and clears the password', async () => {
    mockFetch({ 'GET /users/me': signedOut, 'POST /auth/login': status(401, 'bad', 'UNAUTHORIZED') });
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in to FailureLens' });
    await fillLogin('maya.lin@failurelens.dev', 'wrong-password');
    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('never fakes a login when the backend has no auth endpoint', async () => {
    mockFetch({}); // every route 404, like today's backend
    const { router } = renderApp('/login');
    await screen.findByText(/does not implement GET \/users\/me/i);
    await fillLogin('maya.lin@failurelens.dev', 'Checkout2026');
    expect(await screen.findByText(/does not implement POST \/auth\/login/i)).toBeInTheDocument();
    expect(screen.getByText('FRONTEND ONLY')).toBeInTheDocument();
    expect(screen.getByText(/not/, { selector: 'strong' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('reports an unreachable backend', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in to FailureLens' });
    await fillLogin('maya.lin@failurelens.dev', 'Checkout2026');
    expect(await screen.findByText(/cannot reach the failurelens backend/i)).toBeInTheDocument();
  });

  it('signs in, sends credentials only in the body, and returns to the requested page', async () => {
    let signedIn = false;
    const { calls } = mockFetch({
      'GET /users/me': () => (signedIn ? { status: 200, body: user } : { status: 401, body: { error: { code: 'UNAUTHORIZED', message: 'no', details: [] } } }),
      'POST /auth/login': () => {
        signedIn = true;
        return { status: 200, body: { ok: true } };
      },
      ...emptyLists,
    });
    const { router } = renderApp('/settings');
    await screen.findByRole('heading', { name: 'Sign in to FailureLens' });
    await userEvent.setup().click(screen.getByLabelText('Remember my email'));
    await fillLogin('maya.lin@failurelens.dev', 'Checkout2026');
    expect(await screen.findByRole('heading', { name: 'Environment Locks & Extension Access' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
    expect(calls.find((c) => c.path === '/auth/login')?.body).toEqual({ email: 'maya.lin@failurelens.dev', password: 'Checkout2026' });
    // Remember-me stores the email only — never the password.
    expect(localStorage.getItem('failurelens.rememberedEmail')).toBe('maya.lin@failurelens.dev');
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('Checkout2026');
  });

  it('prevents duplicate submissions while a sign-in is in flight', async () => {
    let release: () => void = () => {};
    const { calls } = mockFetch({
      'GET /users/me': signedOut,
      'POST /auth/login': () => new Promise((resolve) => (release = () => resolve({ status: 401, body: { error: { code: 'UNAUTHORIZED', message: 'x', details: [] } } }))),
    });
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in to FailureLens' });
    const u = await fillLogin('maya.lin@failurelens.dev', 'Checkout2026');
    const button = screen.getByRole('button', { name: /signing in/i });
    expect(button).toBeDisabled();
    await u.click(button);
    expect(calls.filter((c) => c.path === '/auth/login')).toHaveLength(1);
    release();
    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument();
  });
});

describe('logout and session expiry', () => {
  it('logs out and protects private pages again', async () => {
    mockFetch({ 'GET /users/me': ok(user), ...emptyLists });
    const { router } = renderApp('/dashboard');
    await screen.findByRole('heading', { name: 'Engineering Reliability Dashboard' });
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Sign out' })[0]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    await act(() => router.navigate('/dashboard'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('sends the user to login with an "expired" message when the API returns 401', async () => {
    mockFetch({ 'GET /users/me': ok(user), 'GET /projects': signedOut, 'GET /analyses': ok([]), 'GET /risk_predictions': ok([]), 'GET /experiment_runs': ok([]) });
    const { router } = renderApp('/dashboard');
    expect(await screen.findByText(/your session has expired/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toContain('reason=expired');
  });
});

describe('signup and password reset', () => {
  it('validates the signup form and does not pretend registration works', async () => {
    const { calls } = mockFetch({ 'GET /users/me': signedOut });
    renderApp('/signup');
    const u = userEvent.setup();
    const submit = await screen.findByRole('button', { name: 'Create Account' });
    expect(submit).toBeDisabled();
    await u.click(screen.getByLabelText('Full Name'));
    await u.tab();
    expect(screen.getByText('Full name is required.')).toBeInTheDocument();

    await u.type(screen.getByLabelText('Full Name'), 'Maya Lin');
    await u.type(screen.getByLabelText('Work Email'), 'maya.lin@failurelens.dev');
    await u.type(screen.getByLabelText('Password'), 'short');
    await u.tab();
    expect(screen.getByText(/^Password must/)).toBeInTheDocument();
    await u.clear(screen.getByLabelText('Password'));
    await u.type(screen.getByLabelText('Password'), 'Checkout2026');
    expect(screen.getByText('Password strength:')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Confirm Password'), 'Checkout2027');
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(submit).toBeDisabled();

    await u.clear(screen.getByLabelText('Confirm Password'));
    await u.type(screen.getByLabelText('Confirm Password'), 'Checkout2026');
    expect(submit).toBeEnabled();
    await u.click(submit);
    expect(await screen.findByText(/registration is not available/i)).toBeInTheDocument();
    expect(screen.getByText('No account was created.')).toBeInTheDocument();
    expect(screen.queryByText(/account was created\. you can now sign in/i)).not.toBeInTheDocument();
    // Passwords are cleared after the attempt.
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(calls.some((c) => c.path.startsWith('/auth/signup'))).toBe(false);
  });

  it('toggles password visibility', async () => {
    mockFetch({ 'GET /users/me': signedOut });
    renderApp('/login');
    const input = await screen.findByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
  });

  it('navigates to forgot password and validates the email', async () => {
    mockFetch({ 'GET /users/me': signedOut });
    renderApp('/login');
    const u = userEvent.setup();
    await u.click(await screen.findByRole('link', { name: 'Forgot password?' }));
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeDisabled();
    await u.click(screen.getByLabelText('Work Email'));
    await u.tab();
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Work Email'), 'maya.lin@failurelens.dev');
    await u.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    expect(await screen.findByText(/password reset is not available/i)).toBeInTheDocument();
  });
});
