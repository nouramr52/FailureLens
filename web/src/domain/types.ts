/**
 * Frontend-only domain types for areas the backend does NOT provide yet
 * (monitoring, incidents, knowledge base, release decisions, settings, activity).
 * These shapes are a PROPOSED contract: when the backend adds endpoints, align
 * these types with its schemas and switch the matching service to live data.
 */

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'secondary';

export interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'high_tail' | 'down' | 'unknown';
  /** Short metric shown on the topology node, e.g. "42ms" or "2.1% 5xx". */
  headline?: string;
  summary: string;
}

export interface MetricPoint {
  t: string;
  value: number;
}

export interface MetricSeries {
  label: string;
  color: string;
  points: MetricPoint[];
}

export interface MonitoringAlert {
  id: string;
  title: string;
  triggeredAgo: string;
  incidentId?: string;
}

export interface EvidenceBundle {
  id: string;
  contents: string[];
  capturedAgo: string;
  verification: string;
  attachedTo?: string;
}

export interface LogLine {
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  service: string;
  message: string;
}

export interface MonitoringOverview {
  environment: string;
  services: ServiceHealth[];
  /** Caller → callee edges between services (by name). */
  topology: { from: string; to: string }[];
  errorRate: { current: string; series: MetricSeries[] };
  latency: { current: string; series: MetricSeries[]; threshold?: { value: number; label: string } };
  alerts: MonitoringAlert[];
  evidenceBundles: EvidenceBundle[];
  logs: LogLine[];
  resources: string;
}

export type Severity = 'SEV-1' | 'SEV-2' | 'SEV-3' | 'SEV-4';
export type IncidentStatus = 'investigating' | 'mitigated' | 'resolved';

export interface SuspectedCause {
  rank: number;
  title: string;
  /** Confidence supplied by Model B. Shown as-is; never computed in the browser. */
  confidence: number | null;
  evidence: string[];
  linkedAnalysisId?: string;
  verification: 'verified' | 'suspected' | 'rejected';
}

export interface TimelineEvent {
  time: string;
  lane: string;
  title: string;
  detail?: string;
  kind: 'deploy' | 'alert' | 'metric' | 'action' | 'change';
}

export interface RemediationAction {
  title: string;
  detail: string;
  status: 'proposed' | 'in_progress' | 'done';
  source?: string;
}

export interface Incident {
  id: string;
  title: string;
  environment: string;
  service: string;
  severity: Severity;
  status: IncidentStatus;
  startedAgo: string;
  summary: string;
  candidateChange?: { analysisId: string; commit: string; description: string };
  suspectedCauses: SuspectedCause[];
  timeline: TimelineEvent[];
  replay: { feasible: boolean; reason: string; experimentTemplate?: string };
  remediation: RemediationAction[];
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  verification: 'verified_root_cause' | 'unverified_hypothesis' | 'validated_solution';
  cause: string;
  solution?: string;
  components: string[];
  source: string;
  links: { label: string; to: string }[];
}

export type ReleaseRecommendation = 'deploy' | 'caution' | 'review' | 'block';

export interface ReleaseDecision {
  analysisId: string;
  recommendation: ReleaseRecommendation;
  summary: string;
  reasons: string[];
  evidence: { label: string; detail: string; tab: string }[];
  untested: string[];
  approval: { status: 'pending' | 'approved' | 'rejected'; approver?: string; note?: string };
  deployment: { status: 'not_deployed' | 'deployed' | 'blocked'; detail: string };
}

export interface ProjectMember {
  name: string;
  email: string;
  role: string;
}

export interface EnvironmentLock {
  name: string;
  status: string;
  locked: boolean;
  lockReason?: string;
}

export interface ExtensionToken {
  id: string;
  maskedValue: string;
  device: string;
  lastUsed: string;
}

export interface ProjectSettings {
  projectName: string;
  members: ProjectMember[];
  environments: EnvironmentLock[];
  tokens: ExtensionToken[];
}

export interface StagingQueueItem {
  id: string;
  /** Run progress (queued, running, completed...). Kept separate from outcome on purpose. */
  progress: string;
  /** Backend outcome value when the run finished, otherwise null. */
  outcome: string | null;
  description: string;
}

export interface ActivityItem {
  icon: 'ai' | 'experiment' | 'code';
  text: string;
  ago: string;
}

/** Demo-only display metadata for an analysis (title, trigger, release status). */
export interface AnalysisMeta {
  displayId: string;
  title: string;
  trigger: string;
  releaseStatus: string;
  stagingExperimentId?: string;
  stagingSummary?: string;
  projectLabel: string;
}
