/**
 * LIVE mode data states: error, empty and missing values must be shown honestly —
 * never replaced by demo data and never shown as zero risk.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { mockFetch, ok, renderApp, status } from '@/test/helpers';
import type { Analysis } from '@/api/types';

vi.mock('@/config/env', () => ({ appConfig: { apiBaseUrl: '/api/v1', dataMode: 'live', authMode: 'disabled' } }));

afterEach(() => vi.unstubAllGlobals());

const analysis: Analysis = {
  id: '52822af6-2edf-4206-bfbe-0ed141ada009',
  project_id: 'p1',
  change_set_id: 'c1',
  snapshot_id: 's1',
  reasons: ['Checkout timeout reduced'],
  warnings: ['Missing configuration field: circuit_breaker_threshold'],
  created_at: '2026-12-12T13:05:00',
  change_set: { id: 'c1', project_id: 'p1', base_commit: 'a1b2c3d4e5', head_commit: 'b2c3d4e5f6', changed_files: ['services/checkout/config.yaml'], change_kind: 'config_timeout_change', diff_details: { summary: 'Reduced timeout 5s to 1s' } },
  snapshot: { id: 's1', project_id: 'p1', commit_id: 'b2c3d4e5f6', config: {}, missing_fields: [] },
  components: [{ id: 'k1', project_id: 'p1', name: 'checkout', path_mapping: { files: ['services/checkout/config.yaml'] } }],
  relationships: [],
  hypotheses: [{ id: 'h1', project_id: 'p1', analysis_id: '52822af6-2edf-4206-bfbe-0ed141ada009', component_id: 'k1', scenario: 'Checkout may time out', conditions: {}, source: 'manual', proposed_test: {} }],
};

describe('live data states', () => {
  it('shows backend errors instead of falling back to demo data', async () => {
    mockFetch({ 'GET /projects': status(500, 'An unexpected internal server error occurred.', 'INTERNAL_SERVER_ERROR'), 'GET /analyses': ok([]), 'GET /risk_predictions': ok([]), 'GET /experiment_runs': ok([]) });
    renderApp('/dashboard');
    expect(await screen.findByText('An unexpected internal server error occurred.')).toBeInTheDocument();
    expect(screen.getByText('INTERNAL_SERVER_ERROR')).toBeInTheDocument();
    expect(screen.queryByText('commerce-checkout')).not.toBeInTheDocument();
  });

  it('shows empty states when the backend has no records', async () => {
    mockFetch({ 'GET /projects': ok([]), 'GET /analyses': ok([]), 'GET /risk_predictions': ok([]), 'GET /experiment_runs': ok([]) });
    renderApp('/dashboard');
    expect(await screen.findByText('No projects yet.')).toBeInTheDocument();
    expect(screen.getAllByText('No analyses recorded yet.').length).toBeGreaterThan(0);
  });

  it('renders a live analysis with no prediction as Unavailable and keeps manual hypotheses unlabelled as AI', async () => {
    mockFetch({
      [`GET /analyses/${analysis.id}`]: ok(analysis),
      'GET /risk_predictions': ok([]),
      'GET /experiment_runs': ok([]),
      'GET /hypotheses': ok(analysis.hypotheses),
    });
    renderApp(`/analysis/${analysis.id}/overview`);
    // Pipeline step + Model A card both say "Unavailable" (never 0 / low risk).
    expect(await screen.findAllByText('Unavailable')).toHaveLength(2);
    expect(screen.getByText(/This is not the same as zero risk/)).toBeInTheDocument();
    expect(screen.getByText('Not run')).toBeInTheDocument();
    expect(screen.getByText(/No ExperimentRun is linked/)).toBeInTheDocument();
    expect(screen.getByText(/Missing configuration field/)).toBeInTheDocument();

    renderApp(`/analysis/${analysis.id}/hypotheses`);
    expect(await screen.findByText('Source: Manual')).toBeInTheDocument();
    expect(screen.queryByText(/Suspected \(AI\)/)).not.toBeInTheDocument();
  });

  it('shows a not-found message for an unknown analysis', async () => {
    mockFetch({});
    renderApp('/analysis/00000000-0000-0000-0000-000000000000/overview');
    expect(await screen.findByText(/not found, or you do not have access/i)).toBeInTheDocument();
  });
});
