/**
 * TanStack Query hooks: the only way pages and features read server data.
 * Query keys are centralised in `queryKeys` so cache invalidation stays consistent.
 */
import { useQuery } from '@tanstack/react-query';
import { listAnalyses, getAnalysis, type AnalysisFilters } from '@/api/services/analysesService';
import { listProjects } from '@/api/services/projectsService';
import { listHypotheses } from '@/api/services/hypothesesService';
import { listExperimentRuns, type ExperimentRunFilters } from '@/api/services/experimentsService';
import { listRiskPredictions, type RiskPredictionFilters } from '@/api/services/riskService';
import { checkHealth } from '@/api/services/healthService';
import {
  getIncident,
  getMonitoringOverview,
  getProjectSettings,
  getRecentActivity,
  getReleaseDecision,
  getStagingQueue,
  listIncidents,
  searchKnowledge,
} from '@/api/services/demoOnlyServices';

export const queryKeys = {
  projects: ['projects'] as const,
  analyses: (filters: AnalysisFilters = {}) => ['analyses', filters] as const,
  analysis: (id: string) => ['analysis', id] as const,
  hypotheses: (analysisId: string) => ['hypotheses', analysisId] as const,
  experimentRuns: (filters: ExperimentRunFilters) => ['experimentRuns', filters] as const,
  riskPredictions: (filters: RiskPredictionFilters) => ['riskPredictions', filters] as const,
  health: ['health'] as const,
  monitoring: ['monitoring'] as const,
  incidents: ['incidents'] as const,
  incident: (id: string) => ['incident', id] as const,
  knowledge: (q: string) => ['knowledge', q] as const,
  release: (analysisId: string) => ['release', analysisId] as const,
  settings: ['settings'] as const,
  activity: ['activity'] as const,
  stagingQueue: ['stagingQueue'] as const,
};

export const useProjects = () => useQuery({ queryKey: queryKeys.projects, queryFn: listProjects });

export const useAnalyses = (filters: AnalysisFilters = {}) =>
  useQuery({ queryKey: queryKeys.analyses(filters), queryFn: () => listAnalyses(filters) });

export const useAnalysis = (id: string | undefined) =>
  useQuery({ queryKey: queryKeys.analysis(id ?? ''), queryFn: () => getAnalysis(id!), enabled: Boolean(id) });

export const useHypotheses = (analysisId: string | undefined) =>
  useQuery({
    queryKey: queryKeys.hypotheses(analysisId ?? ''),
    queryFn: () => listHypotheses({ analysis_id: analysisId }),
    enabled: Boolean(analysisId),
  });

export const useExperimentRuns = (filters: ExperimentRunFilters, enabled = true) =>
  useQuery({ queryKey: queryKeys.experimentRuns(filters), queryFn: () => listExperimentRuns(filters), enabled });

export const useRiskPredictions = (filters: RiskPredictionFilters, enabled = true) =>
  useQuery({ queryKey: queryKeys.riskPredictions(filters), queryFn: () => listRiskPredictions(filters), enabled });

export const useHealth = () => useQuery({ queryKey: queryKeys.health, queryFn: checkHealth, retry: false });

// Demo-only areas (no backend endpoint yet; see api/services/demoOnlyServices.ts)
export const useMonitoring = () => useQuery({ queryKey: queryKeys.monitoring, queryFn: getMonitoringOverview });
export const useIncidents = () => useQuery({ queryKey: queryKeys.incidents, queryFn: listIncidents });
export const useIncident = (id: string | undefined) =>
  useQuery({ queryKey: queryKeys.incident(id ?? ''), queryFn: () => getIncident(id!), enabled: Boolean(id) });
export const useKnowledgeSearch = (q: string) =>
  useQuery({ queryKey: queryKeys.knowledge(q), queryFn: () => searchKnowledge(q), placeholderData: (prev) => prev });
export const useReleaseDecision = (analysisId: string | undefined) =>
  useQuery({ queryKey: queryKeys.release(analysisId ?? ''), queryFn: () => getReleaseDecision(analysisId!), enabled: Boolean(analysisId) });
export const useProjectSettings = () => useQuery({ queryKey: queryKeys.settings, queryFn: getProjectSettings });
export const useRecentActivity = () => useQuery({ queryKey: queryKeys.activity, queryFn: getRecentActivity });
export const useStagingQueue = () => useQuery({ queryKey: queryKeys.stagingQueue, queryFn: getStagingQueue });
