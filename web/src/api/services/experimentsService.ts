import { request } from '../httpClient';
import { ENDPOINTS } from '../endpoints';
import type { ExperimentOutcome, ExperimentRun, Sourced } from '../types';
import { demo, isDemoMode, live } from './source';
import { demoExperimentRuns, demoHypotheses } from '@/demo/demoData';

export interface ExperimentRunFilters {
  project_id?: string;
  hypothesis_id?: string;
  snapshot_id?: string;
  analysis_id?: string;
  outcome?: ExperimentOutcome;
}

/** GET /experiment_runs?project_id=&hypothesis_id=&snapshot_id=&analysis_id=&outcome= */
export function listExperimentRuns(filters: ExperimentRunFilters = {}): Promise<Sourced<ExperimentRun[]>> {
  if (isDemoMode()) {
    const hypothesisIds = filters.analysis_id
      ? new Set(demoHypotheses.filter((h) => h.analysis_id === filters.analysis_id).map((h) => h.id))
      : null;
    return demo(
      demoExperimentRuns.filter(
        (r) =>
          (!hypothesisIds || hypothesisIds.has(r.hypothesis_id)) &&
          (!filters.project_id || r.project_id === filters.project_id) &&
          (!filters.hypothesis_id || r.hypothesis_id === filters.hypothesis_id) &&
          (!filters.snapshot_id || r.snapshot_id === filters.snapshot_id) &&
          (!filters.outcome || r.outcome === filters.outcome),
      ),
    );
  }
  return live(request<ExperimentRun[]>(ENDPOINTS.experimentRuns.path, { query: { ...filters } }));
}
