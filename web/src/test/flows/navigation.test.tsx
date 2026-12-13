/**
 * Every screen and the connected workflow, in DEMO mode with auth disabled
 * (no backend needed). Checks that demo sections are labelled as DEMO DATA.
 */
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '@/test/helpers';

vi.mock('@/config/env', () => ({ appConfig: { apiBaseUrl: '/api/v1', dataMode: 'demo', authMode: 'disabled' } }));

describe('navigation (demo mode)', () => {
  it('shows the auth-disabled warning and the demo label', async () => {
    renderApp('/dashboard');
    expect(await screen.findByText(/authentication is disabled/i)).toBeInTheDocument();
    expect((await screen.findAllByText('DEMO DATA')).length).toBeGreaterThan(0);
  });

  it('moves through every main navigation item', async () => {
    const { router } = renderApp('/dashboard');
    const u = userEvent.setup();
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const expected: [string, string][] = [
      ['Monitoring', 'Production Service-Health Topology & Telemetry'],
      ['Incidents', 'INC-884 • Checkout 504 Timeout Spike'],
      ['Knowledge Base', 'Connected Knowledge Graph'],
      ['Settings', 'Environment Locks & Extension Access'],
      ['Dashboard', 'Engineering Reliability Dashboard'],
    ];
    for (const [link, heading] of expected) {
      await u.click(within(nav).getByRole('link', { name: link }));
      expect(await screen.findByRole('heading', { name: new RegExp(heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeInTheDocument();
    }
    expect(router.state.location.pathname).toBe('/dashboard');
  });

  it('follows the workflow from dashboard through every analysis tab to monitoring', async () => {
    const { router } = renderApp('/dashboard');
    const u = userEvent.setup();
    await u.click(await screen.findByRole('link', { name: /open investigation/i }));
    expect(await screen.findByRole('heading', { name: /Analysis ANL-4092/ })).toBeInTheDocument();
    expect(await screen.findByText('0.78 • High')).toBeInTheDocument();

    const steps = ['Code Changes', 'Dependencies', 'Hypotheses', 'Risk (Model A)', 'Staging Validation', 'Release Decision'];
    for (const step of steps) {
      await u.click(screen.getByRole('link', { name: `Next: ${step}` }));
      await waitFor(() => expect(screen.getByRole('link', { name: step })).toHaveAttribute('aria-current', 'page'));
    }
    expect(screen.getByText('Recommendation')).toBeInTheDocument();
    await u.click(screen.getByRole('link', { name: 'Next: Production Monitoring' }));
    expect(await screen.findByRole('heading', { name: /Production Service-Health Topology/ })).toBeInTheDocument();
    // The active analysis is kept across screens.
    expect(screen.getByRole('link', { name: /active analysis/i })).toHaveAttribute('href', '/analysis/ANL-4092');
    expect(router.state.location.pathname).toBe('/monitoring');
  });

  it('shows the Model A card (score, threshold, label, version, limitation) on the Analysis overview', async () => {
    renderApp('/analysis/ANL-4092/overview');
    const card = (await screen.findByRole('heading', { name: 'Model A — Commit-Defect Baseline' })).closest('section, article, div[class*="rounded-2xl"]') as HTMLElement;
    expect(within(card).getByText('Threshold')).toBeInTheDocument();
    expect(within(card).getByText('Model version')).toBeInTheDocument();
    expect(within(card).getByText(/not validated on demo-shop/)).toBeInTheDocument();
    expect(screen.getByLabelText(/changed from 5000 ms to 1000 ms/)).toBeInTheDocument();
  });

  it('labels the milestone timeout hypothesis as manual, links it to its analysis and experiment', async () => {
    renderApp('/analysis/ANL-4092/hypotheses');
    expect(await screen.findAllByText('Source: Manual')).not.toHaveLength(0);
    expect(screen.queryByText(/Suspected \(AI\)/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'ANL-4092' })[0]).toHaveAttribute('href', '/analysis/ANL-4092/overview');
    expect(screen.getByRole('link', { name: /EXP-214/ })).toHaveAttribute('href', '/analysis/ANL-4092/validation#run-EXP-214');
  });

  it('shows Model A limitation and keeps a missing prediction as Unavailable', async () => {
    renderApp('/analysis/ANL-4092/risk');
    expect(await screen.findByText(/not validated on demo-shop/i)).toBeInTheDocument();
    renderApp('/analysis/ANL-4085/risk');
    expect(await screen.findByText('Unavailable')).toBeInTheDocument();
  });

  it('validates the release approval form and labels it as a demo interaction', async () => {
    renderApp('/analysis/ANL-4092/release');
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: /record decision/i }));
    expect(screen.getByText('Select a decision.')).toBeInTheDocument();
    expect(screen.getByText(/at least 15 characters/i)).toBeInTheDocument();
    await u.click(screen.getByLabelText('Reject release'));
    await u.type(screen.getByLabelText('Justification'), 'EXP-214 observed the timeout failure.');
    await u.click(screen.getByLabelText(/does not deploy anything/i));
    await u.click(screen.getByRole('button', { name: /record decision/i }));
    expect(await screen.findByText(/was NOT saved/i)).toBeInTheDocument();
  });

  it('opens incident tabs and the knowledge base search filters results', async () => {
    renderApp('/incidents/INC-884/diagnosis');
    expect(await screen.findByText(/Ranked AI-assisted diagnostic hypotheses/)).toBeInTheDocument();
    expect(screen.getAllByText('Suspected').length).toBeGreaterThan(0);

    const { router } = renderApp('/knowledge');
    const u = userEvent.setup();
    await screen.findAllByText('KB-104');
    await u.type(screen.getAllByLabelText('Search the knowledge base')[0], 'warehouse');
    await waitFor(() => expect(router.state.location.search).toBe('?q=warehouse'));
    await waitFor(() => expect(screen.queryAllByText('KB-104')).toHaveLength(0));
  });

  it('shows a 404 page for unknown routes', async () => {
    renderApp('/does-not-exist');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
