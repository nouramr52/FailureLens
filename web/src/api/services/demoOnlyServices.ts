/**
 * Services for areas the backend does NOT implement yet. They always return
 * labelled demo data (source: 'demo'), in both live and demo mode, because there is
 * no endpoint to call. When the backend adds an endpoint, replace the body with
 * `live(request(...))` and add the path to api/endpoints.ts.
 *
 * Missing backend endpoints (see docs/FRONTEND_IMPLEMENTATION.md, section E):
 *   monitoring, incidents, knowledge search, release decisions/approvals,
 *   project members/environments/extension tokens, activity feed.
 */
import type { Sourced } from '../types';
import { demo, demoNotFound } from './source';
import {
  demoAnalysisMeta,
  demoIncidents,
  demoKnowledgeEntries,
  demoMonitoring,
  demoProjectSettings,
  demoRecentActivity,
  demoReleaseDecisions,
  demoStagingQueue,
} from '@/demo/demoData';
import type {
  ActivityItem,
  AnalysisMeta,
  Incident,
  KnowledgeEntry,
  MonitoringOverview,
  ProjectSettings,
  ReleaseDecision,
  StagingQueueItem,
} from '@/domain/types';

export const getMonitoringOverview = (): Promise<Sourced<MonitoringOverview>> => demo(demoMonitoring);

export const listIncidents = (): Promise<Sourced<Incident[]>> => demo(demoIncidents);

export function getIncident(incidentId: string): Promise<Sourced<Incident>> {
  const incident = demoIncidents.find((i) => i.id === incidentId);
  return incident ? demo(incident) : demoNotFound('Incident', incidentId);
}

/** Client-side search over demo entries; the real search belongs to the backend (POST /knowledge/search, proposed). */
export function searchKnowledge(query: string): Promise<Sourced<KnowledgeEntry[]>> {
  const q = query.trim().toLowerCase();
  const matches = q
    ? demoKnowledgeEntries.filter((e) =>
        [e.id, e.title, e.cause, e.solution ?? '', e.source, ...e.components].some((f) => f.toLowerCase().includes(q)),
      )
    : demoKnowledgeEntries;
  return demo(matches);
}

/**
 * Release decision for an analysis. Returns null when none exists (e.g. live analyses),
 * so the screen shows "No release recommendation recorded" instead of inventing one.
 */
export const getReleaseDecision = (analysisId: string): Promise<Sourced<ReleaseDecision | null>> =>
  demo(demoReleaseDecisions[analysisId] ?? null);

export const getProjectSettings = (): Promise<Sourced<ProjectSettings>> => demo(demoProjectSettings);

export const getRecentActivity = (): Promise<Sourced<ActivityItem[]>> => demo(demoRecentActivity);

export const getStagingQueue = (): Promise<Sourced<StagingQueueItem[]>> => demo(demoStagingQueue);

/** Display metadata (title/trigger/status) exists only for demo analyses. */
export const getAnalysisMeta = (analysisId: string): AnalysisMeta | undefined => demoAnalysisMeta[analysisId];
