/**
 * TypeScript mirrors of the backend Pydantic response schemas (backend/app/schemas.py).
 * Keep these in sync when the backend changes. JSON columns are typed as
 * `Record<string, unknown>` because their inner shape is owned by other teammates
 * (Person 3 analysis output, Person 4 experiment runner, Person 5 Model A).
 */

export type UUID = string;
export type JsonObject = Record<string, unknown>;

export interface Project {
  id: UUID;
  name: string;
  repo_url: string;
  created_at: string;
}

export interface Component {
  id: UUID;
  project_id: UUID;
  name: string;
  path_mapping: JsonObject;
}

export interface ComponentRelationship {
  id: UUID;
  project_id: UUID;
  source_component_id: UUID;
  target_component_id: UUID;
  relation_type: string;
  provenance: string;
}

export interface ChangeSet {
  id: UUID;
  project_id: UUID;
  base_commit: string;
  head_commit: string;
  changed_files: unknown[];
  change_kind: string;
  diff_details: JsonObject;
}

export interface Snapshot {
  id: UUID;
  project_id: UUID;
  commit_id: string;
  config: JsonObject;
  missing_fields: string[];
}

export interface Hypothesis {
  id: UUID;
  project_id: UUID;
  analysis_id: UUID;
  component_id: UUID;
  scenario: string;
  conditions: JsonObject;
  /** e.g. "manual". Shown verbatim; the UI never relabels a manual hypothesis as AI-generated. */
  source: string;
  proposed_test: JsonObject;
}

export interface Analysis {
  id: UUID;
  project_id: UUID;
  change_set_id: UUID;
  snapshot_id: UUID;
  reasons: unknown[];
  warnings: unknown[];
  created_at: string;
  change_set: ChangeSet;
  snapshot: Snapshot;
  components: Component[];
  relationships: ComponentRelationship[];
  hypotheses: Hypothesis[];
}

/** Backend enum ExperimentOutcome (backend/app/models.py). */
export type ExperimentOutcome = 'observed' | 'not_observed' | 'inconclusive' | 'not_run';

export interface ExperimentRun {
  id: UUID;
  project_id: UUID;
  hypothesis_id: UUID;
  snapshot_id: UUID;
  settings_workload: JsonObject;
  baseline_observations: JsonObject;
  fault_observations: JsonObject;
  activation_check: JsonObject;
  cleanup_state: string;
  outcome: ExperimentOutcome;
  artifact_refs: JsonObject;
}

export interface RiskPrediction {
  id: UUID;
  project_id: UUID;
  snapshot_id: UUID;
  commit_id: string;
  model_version: string;
  feature_set: string;
  features: JsonObject;
  /** Produced by Model A on the backend side. The frontend only displays it. */
  score: number;
  threshold: number;
  predicted_label: string;
  scope: 'commit_defect_baseline';
}

export interface HealthStatus {
  status: string;
  database: string;
}

/**
 * Expected shape of GET /users/me. PROPOSED: the backend has no user model yet.
 * Only `email` is required; the other fields are displayed when present.
 */
export interface CurrentUser {
  id?: string;
  email: string;
  full_name?: string | null;
  role?: string | null;
}

/**
 * Wrapper returned by every service so screens can label example-backed data.
 * `demo` means the data came from src/demo/demoData.ts, never from the backend.
 */
export interface Sourced<T> {
  data: T;
  source: 'live' | 'demo';
}
