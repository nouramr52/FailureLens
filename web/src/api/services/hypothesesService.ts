import { request } from '../httpClient';
import { ENDPOINTS } from '../endpoints';
import type { Hypothesis, Sourced } from '../types';
import { demo, isDemoMode, live } from './source';
import { demoHypotheses } from '@/demo/demoData';

export interface HypothesisFilters {
  project_id?: string;
  analysis_id?: string;
  component_id?: string;
  source?: string;
}

/** GET /hypotheses?project_id=&analysis_id=&component_id=&source= */
export function listHypotheses(filters: HypothesisFilters = {}): Promise<Sourced<Hypothesis[]>> {
  if (isDemoMode()) {
    return demo(
      demoHypotheses.filter(
        (h) =>
          (!filters.analysis_id || h.analysis_id === filters.analysis_id) &&
          (!filters.project_id || h.project_id === filters.project_id) &&
          (!filters.component_id || h.component_id === filters.component_id) &&
          (!filters.source || h.source === filters.source),
      ),
    );
  }
  return live(request<Hypothesis[]>(ENDPOINTS.hypotheses.path, { query: { ...filters } }));
}
