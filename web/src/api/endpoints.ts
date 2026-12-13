/**
 * Every backend path the frontend uses, in one place.
 *
 * Paths are relative to appConfig.apiBaseUrl (default /api/v1).
 * `status` documents where each path comes from so nobody mistakes a proposal
 * for a working endpoint:
 *   - implemented: exists in backend/app/main.py today
 *   - proposed:    named in "FailureLens Frontend Architecture and Tooling" (Dec 8, 2026)
 *                  but NOT implemented by the backend yet; calls will fail until it is
 *   - missing:     not defined anywhere yet; the frontend does NOT call it and
 *                  shows "not available" instead (see docs/FRONTEND_IMPLEMENTATION.md)
 */

export type EndpointStatus = 'implemented' | 'proposed' | 'missing';

interface EndpointInfo {
  path: string;
  status: EndpointStatus;
}

export const ENDPOINTS = {
  health: { path: '/health', status: 'implemented' },
  projects: { path: '/projects', status: 'implemented' },
  analyses: { path: '/analyses', status: 'implemented' },
  hypotheses: { path: '/hypotheses', status: 'implemented' },
  experimentRuns: { path: '/experiment_runs', status: 'implemented' },
  riskPredictions: { path: '/risk_predictions', status: 'implemented' },

  // Authentication (architecture doc, section 3.3 and 4.1: cookie session + GET /users/me)
  authLogin: { path: '/auth/login', status: 'proposed' },
  currentUser: { path: '/users/me', status: 'proposed' },
  authLogout: { path: '/auth/logout', status: 'missing' },
  authSignup: { path: '/auth/signup', status: 'missing' },
  authForgotPassword: { path: '/auth/forgot-password', status: 'missing' },
} as const satisfies Record<string, EndpointInfo>;

export type EndpointName = keyof typeof ENDPOINTS;

/** Builds `/projects/{id}/components` style paths without manual string concatenation in UI code. */
export const paths = {
  project: (projectId: string) => `${ENDPOINTS.projects.path}/${encodeURIComponent(projectId)}`,
  projectComponents: (projectId: string) => `${paths.project(projectId)}/components`,
  projectRelationships: (projectId: string) => `${paths.project(projectId)}/component_relationships`,
  analysis: (analysisId: string) => `${ENDPOINTS.analyses.path}/${encodeURIComponent(analysisId)}`,
  riskPrediction: (id: string) => `${ENDPOINTS.riskPredictions.path}/${encodeURIComponent(id)}`,
  experimentRun: (id: string) => `${ENDPOINTS.experimentRuns.path}/${encodeURIComponent(id)}`,
};
