import { request } from '../httpClient';
import { ENDPOINTS } from '../endpoints';
import type { RiskPrediction, Sourced } from '../types';
import { demo, isDemoMode, live } from './source';
import { demoRiskPredictions } from '@/demo/demoData';

export interface RiskPredictionFilters {
  project_id?: string;
  snapshot_id?: string;
  commit_id?: string;
  model_version?: string;
  predicted_label?: string;
}

/**
 * GET /risk_predictions?... — Model A commit-defect baseline predictions.
 * An empty list means "no prediction recorded"; the UI shows "Unavailable", never zero risk.
 * The frontend never computes or adjusts a score.
 */
export function listRiskPredictions(filters: RiskPredictionFilters = {}): Promise<Sourced<RiskPrediction[]>> {
  if (isDemoMode()) {
    return demo(
      demoRiskPredictions.filter(
        (r) =>
          (!filters.project_id || r.project_id === filters.project_id) &&
          (!filters.snapshot_id || r.snapshot_id === filters.snapshot_id) &&
          (!filters.commit_id || r.commit_id === filters.commit_id),
      ),
    );
  }
  return live(request<RiskPrediction[]>(ENDPOINTS.riskPredictions.path, { query: { ...filters } }));
}
