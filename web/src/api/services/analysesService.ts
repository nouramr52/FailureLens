import { ApiError } from '../errors';
import { request } from '../httpClient';
import { ENDPOINTS, paths } from '../endpoints';
import type { Analysis, Sourced } from '../types';
import { demo, demoNotFound, isDemoMode, live } from './source';
import { demoAnalyses } from '@/demo/demoData';

export interface AnalysisFilters {
  project_id?: string;
  change_set_id?: string;
  snapshot_id?: string;
  commit_id?: string;
}

/** GET /analyses?project_id=&change_set_id=&snapshot_id=&commit_id= (backend: newest first). */
export function listAnalyses(filters: AnalysisFilters = {}): Promise<Sourced<Analysis[]>> {
  if (isDemoMode()) {
    return demo(
      demoAnalyses.filter(
        (a) =>
          (!filters.project_id || a.project_id === filters.project_id) &&
          (!filters.snapshot_id || a.snapshot_id === filters.snapshot_id) &&
          (!filters.change_set_id || a.change_set_id === filters.change_set_id) &&
          (!filters.commit_id || a.snapshot.commit_id === filters.commit_id),
      ),
    );
  }
  return live(request<Analysis[]>(ENDPOINTS.analyses.path, { query: { ...filters } }));
}

/** GET /analyses/{id} — includes change set, snapshot, components, relationships, hypotheses. */
export function getAnalysis(analysisId: string): Promise<Sourced<Analysis>> {
  if (isDemoMode()) {
    const analysis = demoAnalyses.find((a) => a.id === analysisId);
    return analysis ? demo(analysis) : demoNotFound('Analysis', analysisId);
  }
  return live(
    request<Analysis>(paths.analysis(analysisId)).catch((error: unknown) => {
      // FastAPI answers 422 when the path ID is not a UUID: treat it as "not found".
      if (error instanceof ApiError && error.status === 422) {
        throw new ApiError('not_found', `'${analysisId}' is not a valid analysis ID.`, { status: 404, code: 'NOT_FOUND' });
      }
      throw error;
    }),
  );
}
