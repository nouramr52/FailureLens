/**
 * DEMO DATA — the illustrative "commerce-checkout timeout" scenario from the UI designs.
 *
 * This is the ONLY file that contains example records (team rule: "Keep example data in
 * one file and label example-backed sections DEMO DATA"). Services return these records
 * with `source: 'demo'` so every screen shows a DEMO DATA badge next to them.
 *
 * Backend-backed records (projects, analyses, hypotheses, experiment runs, risk
 * predictions) use the exact backend response shapes from src/api/types.ts, so switching
 * a screen to live data does not change the component code.
 *
 * None of these numbers are real results. Do not cite them as measurements.
 */
import type {
  Analysis,
  ExperimentRun,
  Hypothesis,
  Project,
  RiskPrediction,
} from '@/api/types';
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

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const demoProjects: Project[] = [
  {
    id: 'proj-commerce-checkout',
    name: 'commerce-checkout',
    repo_url: 'https://github.com/failurelens/commerce-checkout',
    created_at: '2026-11-02T09:00:00Z',
  },
  {
    id: 'proj-inventory-ledger',
    name: 'inventory-ledger',
    repo_url: 'https://github.com/failurelens/inventory-ledger',
    created_at: '2026-10-21T09:00:00Z',
  },
  {
    id: 'proj-auth-edge-gateway',
    name: 'auth-edge-gateway',
    repo_url: 'https://github.com/failurelens/auth-edge-gateway',
    created_at: '2026-10-05T09:00:00Z',
  },
];

/** Project descriptions (no backend field yet; shown only in demo). */
export const demoProjectDescriptions: Record<string, string> = {
  'proj-commerce-checkout': 'Payment orchestration, cart lock, and gateway retry worker.',
  'proj-inventory-ledger': 'Stock reservation, warehouse sync, and idempotent locks.',
  'proj-auth-edge-gateway': 'JWT token verification and rate-limiter middleware.',
};

/** Number of services mapped per project (no backend field yet; shown only in demo). */
export const demoProjectServiceCounts: Record<string, number> = {
  'proj-commerce-checkout': 12,
  'proj-inventory-ledger': 8,
  'proj-auth-edge-gateway': 6,
};

// ---------------------------------------------------------------------------
// Analyses (backend AnalysisResponse shape)
// ---------------------------------------------------------------------------

const checkoutPatch = `--- a/src/clients/paymentClient.ts
+++ b/src/clients/paymentClient.ts
@@ -18,9 +18,13 @@ export function createPaymentClient(cfg: ClientConfig) {
   return new HttpClient({
     baseUrl: cfg.paymentGatewayUrl,
-    timeoutMs: TIMEOUTS.PAYMENT_GATEWAY_MS, // 5000
-    retries: 3,
+    timeoutMs: TIMEOUTS.PAYMENT_GATEWAY_MS, // 1000
+    retries: 3,
+    retryOn: ['ETIMEDOUT', 'ECONNRESET'],
+    onTimeout: (req) => metrics.increment('payment.timeout', { route: req.route }),
   });
 }
--- a/src/config/timeouts.ts
+++ b/src/config/timeouts.ts
@@ -4,7 +4,14 @@
 export const TIMEOUTS = {
-  PAYMENT_GATEWAY_MS: 5000,
+  PAYMENT_GATEWAY_MS: 1000,
   INVENTORY_MS: 1500,
 };`;

export const demoAnalyses: Analysis[] = [
  {
    id: 'ANL-4092',
    project_id: 'proj-commerce-checkout',
    change_set_id: 'chg-8f3a19c',
    snapshot_id: 'snap-20261212-1305',
    created_at: '2026-12-12T13:05:00Z',
    reasons: [
      'checkout-service synchronous HTTP timeout to payment-gateway reduced from 5000ms to 1000ms.',
      'Observed production p99 payment-gateway latency (1140ms) exceeds the new 1000ms timeout.',
      '3 automatic retries are retained, so timeouts can multiply load on payment-gateway.',
    ],
    warnings: [
      'Checkout client timeout reduced from 5000ms to 1000ms, below observed production p99 payment-gateway latency (1140ms).',
      'Production failure risk score is Unknown (only Model A commit-defect prediction is available).',
    ],
    change_set: {
      id: 'chg-8f3a19c',
      project_id: 'proj-commerce-checkout',
      base_commit: '41d0e7a',
      head_commit: '8f3a19c',
      change_kind: 'config_timeout_change',
      changed_files: [
        { path: 'src/clients/paymentClient.ts', additions: 6, deletions: 2, category: 'code' },
        { path: 'src/config/timeouts.ts', additions: 8, deletions: 1, category: 'configuration' },
      ],
      diff_details: {
        parameter: 'TIMEOUTS.PAYMENT_GATEWAY_MS',
        old_value: 5000,
        new_value: 1000,
        retries: 3,
        summary: 'timeout 5s → 1s',
        author: 'Maya Lin',
        patch: checkoutPatch,
      },
    },
    snapshot: {
      id: 'snap-20261212-1305',
      project_id: 'proj-commerce-checkout',
      commit_id: '8f3a19c',
      config: {
        'checkout-service': { payment_client: { timeout_ms: 1000, retries: 3 } },
        'payment-gateway': { observed_p99_latency_ms: 1140 },
      },
      missing_fields: ['checkout-service.payment_client.circuit_breaker_threshold'],
    },
    components: [
      { id: 'cmp-checkout', project_id: 'proj-commerce-checkout', name: 'checkout-service', path_mapping: { root: 'src', files: ['src/clients/paymentClient.ts', 'src/config/timeouts.ts'] } },
      { id: 'cmp-payment', project_id: 'proj-commerce-checkout', name: 'payment-gateway', path_mapping: { root: 'services/payment-gateway' } },
      { id: 'cmp-api', project_id: 'proj-commerce-checkout', name: 'api-gateway', path_mapping: { root: 'services/api-gateway' } },
      { id: 'cmp-retry', project_id: 'proj-commerce-checkout', name: 'retry-worker', path_mapping: { root: 'services/retry-worker', kind: 'queue' } },
    ],
    relationships: [
      { id: 'rel-1', project_id: 'proj-commerce-checkout', source_component_id: 'cmp-api', target_component_id: 'cmp-checkout', relation_type: 'calls', provenance: 'static_ast_analysis' },
      { id: 'rel-2', project_id: 'proj-commerce-checkout', source_component_id: 'cmp-checkout', target_component_id: 'cmp-payment', relation_type: 'calls', provenance: 'static_ast_analysis' },
      { id: 'rel-3', project_id: 'proj-commerce-checkout', source_component_id: 'cmp-checkout', target_component_id: 'cmp-retry', relation_type: 'enqueues', provenance: 'declared_component_map' },
    ],
    hypotheses: [],
  },
  {
    id: 'ANL-4088',
    project_id: 'proj-inventory-ledger',
    change_set_id: 'chg-4d91c02',
    snapshot_id: 'snap-20261212-1010',
    created_at: '2026-12-12T10:10:00Z',
    reasons: ['Batch reservation lock TTL increased; no downstream timeout changes detected.'],
    warnings: [],
    change_set: {
      id: 'chg-4d91c02',
      project_id: 'proj-inventory-ledger',
      base_commit: '9ab31e0',
      head_commit: '4d91c02',
      change_kind: 'code_change',
      changed_files: [{ path: 'internal/reservation/reservationPool.go', additions: 19, deletions: 7, category: 'code' }],
      diff_details: { summary: 'batch lock TTL', parameter: 'lockTTL', old_value: '2s', new_value: '5s' },
    },
    snapshot: { id: 'snap-20261212-1010', project_id: 'proj-inventory-ledger', commit_id: '4d91c02', config: {}, missing_fields: [] },
    components: [
      { id: 'cmp-ledger', project_id: 'proj-inventory-ledger', name: 'inventory-ledger', path_mapping: { root: 'internal', files: ['internal/reservation/reservationPool.go'] } },
      { id: 'cmp-orderdb', project_id: 'proj-inventory-ledger', name: 'order-db', path_mapping: { root: 'db' } },
    ],
    relationships: [
      { id: 'rel-4', project_id: 'proj-inventory-ledger', source_component_id: 'cmp-ledger', target_component_id: 'cmp-orderdb', relation_type: 'reads_writes', provenance: 'static_ast_analysis' },
    ],
    hypotheses: [],
  },
  {
    id: 'ANL-4085',
    project_id: 'proj-auth-edge-gateway',
    change_set_id: 'chg-e11b74a',
    snapshot_id: 'snap-20261211-1622',
    created_at: '2026-12-11T16:22:00Z',
    reasons: ['JWKS cache refresh interval changed.'],
    warnings: ['Model A provider was offline; no risk prediction was recorded.'],
    change_set: {
      id: 'chg-e11b74a',
      project_id: 'proj-auth-edge-gateway',
      base_commit: '0c7d2f1',
      head_commit: 'e11b74a',
      change_kind: 'code_change',
      changed_files: ['src/jwks/cache.ts'],
      diff_details: { summary: 'JWKS cache' },
    },
    snapshot: { id: 'snap-20261211-1622', project_id: 'proj-auth-edge-gateway', commit_id: 'e11b74a', config: {}, missing_fields: [] },
    components: [
      { id: 'cmp-auth', project_id: 'proj-auth-edge-gateway', name: 'auth-edge-gateway', path_mapping: { root: 'src', files: ['src/jwks/cache.ts'] } },
    ],
    relationships: [],
    hypotheses: [],
  },
];

export const demoHypotheses: Hypothesis[] = [
  {
    id: 'HYP-1',
    project_id: 'proj-commerce-checkout',
    analysis_id: 'ANL-4092',
    component_id: 'cmp-checkout',
    scenario: 'Checkout may time out when payment-gateway takes longer than 1 second, returning 504 to shoppers.',
    conditions: { target_dependency: 'payment-gateway', injected_latency_ms: 1500, configured_timeout_ms: 1000, retries: 3 },
    // Milestone hypothesis: written by an engineer (Person 3's manual hypothesis), never AI.
    source: 'manual',
    proposed_test: { tool: 'toxiproxy', proxy: 'checkout_to_payment', toxic_type: 'latency', latency_ms: 1500, expected_failure: 'checkout_http_504_rate > 0.05' },
  },
  {
    id: 'HYP-2',
    project_id: 'proj-commerce-checkout',
    analysis_id: 'ANL-4092',
    component_id: 'cmp-payment',
    scenario: '3 synchronous retries on timeout amplify load on payment-gateway and exhaust its connection pool (retry storm).',
    conditions: { target_dependency: 'payment-gateway', injected_latency_ms: 1200, concurrent_users: 200, retries: 3 },
    source: 'manual',
    proposed_test: { tool: 'toxiproxy', proxy: 'checkout_to_payment', toxic_type: 'latency', latency_ms: 1200, expected_failure: 'payment_pool_utilisation > 0.95' },
  },
];
demoAnalyses[0].hypotheses = demoHypotheses;

export const demoAnalysisMeta: Record<string, AnalysisMeta> = {
  'ANL-4092': {
    displayId: 'ANL-4092',
    title: 'commerce-checkout • Reduce payment-gateway client timeout from 5000ms to 1000ms',
    trigger: 'Triggered from VS Code by Maya Lin',
    releaseStatus: 'Awaiting Release Decision',
    stagingExperimentId: 'EXP-214',
    stagingSummary: 'Verified evidence: timeout rate rose from 0.2% to 18.4% under a 1.5 s Payment delay.',
    projectLabel: 'commerce-checkout',
  },
  'ANL-4088': {
    displayId: 'ANL-4088',
    title: 'inventory-ledger • batch lock TTL',
    trigger: 'Triggered from CI',
    releaseStatus: 'Approved • Deployed',
    projectLabel: 'inventory-ledger',
  },
  'ANL-4085': {
    displayId: 'ANL-4085',
    title: 'auth-edge-gateway • JWKS cache',
    trigger: 'Triggered from CI',
    releaseStatus: 'Provider Offline',
    projectLabel: 'auth-edge-gateway',
  },
};

// ---------------------------------------------------------------------------
// Experiment runs (backend ExperimentRunResponse shape)
// ---------------------------------------------------------------------------

export const demoExperimentRuns: ExperimentRun[] = [
  {
    id: 'EXP-214',
    project_id: 'proj-commerce-checkout',
    hypothesis_id: 'HYP-1',
    snapshot_id: 'snap-20261212-1305',
    settings_workload: {
      environment: 'checkout-staging-eu1',
      endpoint: 'POST /v2/checkout',
      rps: 40,
      duration_seconds: 300,
      injected_fault: { tool: 'toxiproxy', proxy: 'checkout_to_payment', latency_ms: 1500 },
    },
    baseline_observations: { total_requests: 12000, timeout_rate: '0.2%', http_504_count: 24, p95_latency_ms: 412 },
    fault_observations: { total_requests: 12000, timeout_rate: '18.4%', http_504_count: 2208, p95_latency_ms: 1004 },
    activation_check: { fault_injected: true, proxy_toxic_active: true, observed_downstream_delay_ms: 1512 },
    cleanup_state: 'verified_clean',
    outcome: 'observed',
    artifact_refs: {
      logs_uri: 'artifacts/runs/EXP-214/logs.json',
      metrics_uri: 'artifacts/runs/EXP-214/metrics.json',
      toxiproxy_config_uri: 'artifacts/runs/EXP-214/toxiproxy.json',
    },
  },
  {
    id: 'EXP-215',
    project_id: 'proj-commerce-checkout',
    hypothesis_id: 'HYP-2',
    snapshot_id: 'snap-20261212-1305',
    settings_workload: {
      environment: 'checkout-staging-eu1',
      endpoint: 'POST /v2/checkout',
      concurrent_users: 200,
      injected_fault: { tool: 'toxiproxy', proxy: 'checkout_to_payment', latency_ms: 1200 },
    },
    baseline_observations: {},
    fault_observations: {},
    activation_check: {},
    cleanup_state: 'not_started',
    outcome: 'not_run',
    artifact_refs: {},
  },
];

/** Demo-only execution progress and log tail (the backend has no job tracking yet). */
export const demoExperimentProgress: Record<string, { steps: { label: string; state: 'done' | 'active' | 'pending' | 'failed' }[]; logs: string[] }> = {
  'EXP-214': {
    steps: [
      { label: 'Readiness check', state: 'done' },
      { label: 'Baseline workload', state: 'done' },
      { label: 'Fault activation', state: 'done' },
      { label: 'Fault workload', state: 'done' },
      { label: 'Cleanup & recovery', state: 'done' },
    ],
    logs: [
      '13:02:11 runner  readiness: checkout-service v8f3a19c healthy, timeout_ms=1000',
      '13:02:40 runner  baseline: 12000 req, timeout_rate=0.2%, p95=412ms',
      '13:07:41 runner  toxic latency=1500ms added to checkout_to_payment',
      '13:07:44 runner  activation verified: downstream delay 1512ms',
      '13:12:45 runner  fault: 12000 req, timeout_rate=18.4%, p95=1004ms',
      '13:12:52 runner  cleanup: toxic removed, recovery verified',
    ],
  },
  'EXP-215': {
    steps: [
      { label: 'Readiness check', state: 'pending' },
      { label: 'Baseline workload', state: 'pending' },
      { label: 'Fault activation', state: 'pending' },
      { label: 'Fault workload', state: 'pending' },
      { label: 'Cleanup & recovery', state: 'pending' },
    ],
    logs: [],
  },
};

// ---------------------------------------------------------------------------
// Risk predictions (backend RiskPredictionResponse shape) — Model A output
// ---------------------------------------------------------------------------

export const demoRiskPredictions: RiskPrediction[] = [
  {
    id: 'risk-4092',
    project_id: 'proj-commerce-checkout',
    snapshot_id: 'snap-20261212-1305',
    commit_id: '8f3a19c',
    model_version: 'model_a_diff6_rf_v0.1.0',
    feature_set: 'diff6',
    features: { la: 14, ld: 3, nf: 2, nd: 2, ns: 1, ent: 0.92 },
    score: 0.78,
    threshold: 0.6,
    predicted_label: 'high_risk',
    scope: 'commit_defect_baseline',
  },
  {
    id: 'risk-4088',
    project_id: 'proj-inventory-ledger',
    snapshot_id: 'snap-20261212-1010',
    commit_id: '4d91c02',
    model_version: 'model_a_diff6_rf_v0.1.0',
    feature_set: 'diff6',
    features: { la: 19, ld: 7, nf: 1, nd: 1, ns: 1, ent: 0 },
    score: 0.21,
    threshold: 0.6,
    predicted_label: 'low_risk',
    scope: 'commit_defect_baseline',
  },
  // ANL-4085 intentionally has NO prediction: the UI must show "Unknown", never 0.
];

// ---------------------------------------------------------------------------
// Release decisions (no backend endpoint yet)
// ---------------------------------------------------------------------------

export const demoReleaseDecisions: Record<string, ReleaseDecision> = {
  'ANL-4092': {
    analysisId: 'ANL-4092',
    recommendation: 'block',
    summary: 'Staging experiment EXP-214 observed the timeout failure. Hold the release until the timeout is raised or retries are reduced.',
    reasons: [
      'EXP-214 (verified fault activation) observed timeout rate rising from 0.2% to 18.4%.',
      'New 1000ms timeout is below observed production p99 payment-gateway latency (1140ms).',
      'Knowledge base entry KB-104 records the same retry-amplification pattern (INC-862).',
    ],
    evidence: [
      { label: 'EXP-214 • Observed', detail: 'Staging fault experiment, cleanup verified', tab: 'validation' },
      { label: 'Model A • 0.78 high_risk', detail: 'Commit-defect baseline only — not a release-failure prediction', tab: 'risk' },
      { label: 'KB-104 • Verified root cause', detail: 'Synchronous retry amplification on payment-gateway timeouts', tab: 'knowledge' },
    ],
    untested: ['HYP-2 retry-storm simulation (EXP-215) has not run yet.'],
    approval: { status: 'pending' },
    deployment: { status: 'not_deployed', detail: 'checkout-prod is locked (deploy freeze for INC-884). FailureLens records deployments; it never deploys.' },
  },
  'ANL-4088': {
    analysisId: 'ANL-4088',
    recommendation: 'deploy',
    summary: 'No failure hypotheses were confirmed for the lock TTL change.',
    reasons: ['Model A baseline predicted low_risk (0.21).'],
    evidence: [],
    untested: [],
    approval: { status: 'approved', approver: 'Maya Lin', note: 'Low impact, verified in staging.' },
    deployment: { status: 'deployed', detail: 'Deployment event recorded for inventory-prod.' },
  },
};

// ---------------------------------------------------------------------------
// Dashboard extras
// ---------------------------------------------------------------------------

export const demoStagingQueue: StagingQueueItem[] = [
  { id: 'EXP-214', progress: 'completed', outcome: 'observed', description: 'Review staging evidence for ANL-4092 before release decision.' },
  { id: 'EXP-215', progress: 'ready_to_run', outcome: null, description: 'Retry-storm simulation for checkout-service connection pool.' },
];

export const demoRecentActivity: ActivityItem[] = [
  { icon: 'ai', text: 'Engineer recorded 2 manual hypotheses for ANL-4092', ago: '10m ago' },
  { icon: 'experiment', text: 'Staging experiment EXP-214 finished on checkout-staging-eu1', ago: '6m ago' },
  { icon: 'code', text: 'VS Code extension synced uncommitted diff from Maya Lin', ago: '12m ago' },
];

export const demoCodeChangeAges: Record<string, string> = {
  'ANL-4092': '12m ago',
  'ANL-4088': '3h ago',
  'ANL-4085': '1d ago',
};

// ---------------------------------------------------------------------------
// Production monitoring (no backend endpoint yet)
// ---------------------------------------------------------------------------

const minutes = ['13:00', '13:05', '13:10', '13:15', '13:20', '13:25', '13:30', '13:35', '13:40'];
const series = (values: number[]) => values.map((value, i) => ({ t: minutes[i], value }));

export const demoMonitoring: MonitoringOverview = {
  environment: 'checkout-prod',
  services: [
    { name: 'api-gateway', status: 'healthy', headline: '42ms', summary: 'Err: 0.08% • p95: 42ms • CPU: 31%' },
    { name: 'checkout-service', status: 'degraded', headline: '2.1% 5xx', summary: 'Err: 2.1% • p95: 890ms • CPU: 68%' },
    { name: 'payment-gateway', status: 'high_tail', headline: '1,140ms', summary: 'Err: 0.4% • p99: 1,140ms • Pool: 74%' },
    { name: 'order-db', status: 'healthy', headline: '14ms', summary: 'Err: 0.00% • p95: 14ms • Mem: 58%' },
  ],
  // Caller → callee edges for the topology diagram.
  topology: [
    { from: 'api-gateway', to: 'checkout-service' },
    { from: 'checkout-service', to: 'payment-gateway' },
    { from: 'checkout-service', to: 'order-db' },
  ],
  errorRate: {
    current: '2.10%',
    series: [{ label: '5xx %', color: '#f87171', points: series([0.2, 0.25, 0.3, 0.6, 1.0, 1.9, 2.2, 2.1, 2.1]) }],
  },
  latency: {
    current: '1,140 ms',
    series: [
      { label: 'p99', color: '#22d3ee', points: series([620, 650, 700, 790, 900, 1040, 1150, 1120, 1140]) },
      { label: 'p95', color: '#3b82f6', points: series([480, 500, 520, 560, 640, 760, 870, 860, 890]) },
    ],
    threshold: { value: 1000, label: '1000ms client timeout' },
  },
  alerts: [{ id: 'ALT-309', title: 'checkout-service 504 Timeout Spike', triggeredAgo: '14m ago', incidentId: 'INC-884' }],
  evidenceBundles: [
    { id: 'EVB-9921', contents: ['Trace', 'Heap', 'p99 Snapshot'], capturedAgo: '12m ago', verification: 'Verified Telemetry', attachedTo: 'INC-884' },
  ],
  logs: [
    { time: '13:14:02.118', level: 'INFO', service: 'api-gateway', message: 'POST /v2/checkout 200 412ms' },
    { time: '13:14:03.842', level: 'WARN', service: 'checkout-service', message: 'payment-gateway response exceeded 1000ms (1142ms)' },
    { time: '13:14:05.084', level: 'ERROR', service: 'checkout-service', message: 'Upstream 504 Gateway Timeout • trace_id=9c44a1f' },
  ],
  resources: 'CPU: 68% | Mem: 2.4/4.0 GB',
};

// ---------------------------------------------------------------------------
// Incidents (no backend endpoint yet) — Model B output is "suspected" only
// ---------------------------------------------------------------------------

export const demoIncidents: Incident[] = [
  {
    id: 'INC-884',
    title: 'Checkout 504 Timeout Spike',
    environment: 'checkout-prod',
    service: 'checkout-service',
    severity: 'SEV-2',
    status: 'investigating',
    startedAgo: '14m ago',
    summary: 'Elevated 504 Gateway Timeout errors on checkout-service affecting 2.1% of EU-West checkout requests.',
    candidateChange: { analysisId: 'ANL-4092', commit: '8f3a19c', description: 'Timeout change 5000ms → 1000ms flagged as high-risk in staging.' },
    suspectedCauses: [
      {
        rank: 1,
        title: 'checkout-service timeout (1000ms) below payment-gateway p99 latency (1140ms)',
        confidence: 0.81,
        evidence: ['ALT-309 504 spike began 2m after deploy of 8f3a19c', 'EXP-214 observed the same failure in staging', 'KB-104 verified root cause'],
        linkedAnalysisId: 'ANL-4092',
        verification: 'suspected',
      },
      {
        rank: 2,
        title: 'payment-gateway connection pool saturation from synchronous retries',
        confidence: 0.44,
        evidence: ['Pool utilisation 74% and rising', 'Retry count 3 on every timeout'],
        verification: 'suspected',
      },
    ],
    timeline: [
      { time: '12:58', lane: 'deploy', title: 'Deploy 8f3a19c to checkout-prod', kind: 'deploy' },
      { time: '13:00', lane: 'metrics', title: 'payment-gateway p99 crosses 1000ms', kind: 'metric' },
      { time: '13:00', lane: 'alerts', title: 'ALT-309 504 Timeout Spike fired', kind: 'alert' },
      { time: '13:02', lane: 'actions', title: 'INC-884 opened, checkout-prod deploy freeze', kind: 'action' },
      { time: '13:02', lane: 'evidence', title: 'EVB-9921 evidence bundle captured', kind: 'change' },
    ],
    replay: {
      feasible: true,
      reason: 'Staging environment checkout-staging-eu1 is unlocked and the EXP-214 template matches this incident.',
      experimentTemplate: 'EXP-214 (latency fault on checkout_to_payment)',
    },
    remediation: [
      { title: 'Roll back timeout to 3500ms', detail: 'Matches KB-104 validated solution (minimum 3500ms + exponential jitter).', status: 'proposed', source: 'KB-104' },
      { title: 'Reduce synchronous retries to 1', detail: 'Limits retry amplification while timeout is investigated.', status: 'proposed' },
      { title: 'Deploy freeze on checkout-prod', detail: 'Applied automatically when INC-884 opened.', status: 'done' },
    ],
  },
  {
    id: 'INC-881',
    title: 'Intermittent lock contention on EU-West warehouse shard',
    environment: 'inventory-prod',
    service: 'reservation-worker',
    severity: 'SEV-3',
    status: 'mitigated',
    startedAgo: '4h ago',
    summary: 'Intermittent lock contention on EU-West warehouse shard during batch reservation.',
    suspectedCauses: [
      { rank: 1, title: 'Long-lived row locks during flash-sale batch reservation', confidence: null, evidence: ['KB-098 previous hypothesis (unverified)'], verification: 'suspected' },
    ],
    timeline: [
      { time: '09:12', lane: 'alerts', title: 'Lock wait p99 above 2s', kind: 'alert' },
      { time: '09:30', lane: 'actions', title: 'Batch size reduced (mitigation)', kind: 'action' },
    ],
    replay: { feasible: false, reason: 'No experiment template exists for database lock contention yet.' },
    remediation: [{ title: 'Reduce reservation batch size', detail: 'Applied as mitigation.', status: 'done' }],
  },
  {
    id: 'INC-862',
    title: 'Payment gateway retry amplification',
    environment: 'checkout-prod',
    service: 'payment-gateway',
    severity: 'SEV-2',
    status: 'resolved',
    startedAgo: '3d ago',
    summary: 'Synchronous retries on gateway timeouts exhausted the worker pool.',
    suspectedCauses: [
      { rank: 1, title: 'HTTP timeout below 1.5x downstream p99 latency with 3x retries', confidence: 0.9, evidence: ['EVB-9801'], verification: 'verified' },
    ],
    timeline: [{ time: 'Dec 9 14:10', lane: 'alerts', title: 'Worker pool exhausted', kind: 'alert' }],
    replay: { feasible: false, reason: 'Incident resolved; replay already verified the cause (EVB-9801).' },
    remediation: [{ title: 'Enforce minimum 3500ms timeout + exponential jitter', detail: 'Validated solution stored as KB-104.', status: 'done' }],
  },
];

// ---------------------------------------------------------------------------
// Knowledge base (no backend endpoint yet)
// ---------------------------------------------------------------------------

export const demoKnowledgeEntries: KnowledgeEntry[] = [
  {
    id: 'KB-104',
    title: 'Synchronous Retry Amplification on Payment Gateway Timeouts',
    verification: 'verified_root_cause',
    cause: 'Setting HTTP timeout below 1.5x downstream p99 latency combined with 3x synchronous retries exhausts worker pools.',
    solution: 'Enforce minimum 3500ms timeout + exponential jitter.',
    components: ['checkout-service', 'payment-gateway'],
    source: 'EVB-9801',
    links: [
      { label: 'Open INC-862', to: '/incidents/INC-862' },
      { label: 'Open ANL-4092', to: '/analysis/ANL-4092' },
    ],
  },
  {
    id: 'KB-098',
    title: 'Warehouse Lock Contention During Batch Reservation',
    verification: 'unverified_hypothesis',
    cause: 'Long-lived row locks on EU-West shard during concurrent flash-sale checkouts.',
    components: ['inventory-ledger', 'order-db'],
    source: 'Unknown',
    links: [{ label: 'Open INC-881', to: '/incidents/INC-881' }],
  },
];

// ---------------------------------------------------------------------------
// Settings (no backend endpoint yet)
// ---------------------------------------------------------------------------

export const demoProjectSettings: ProjectSettings = {
  projectName: 'commerce-checkout',
  members: [
    { name: 'Maya Lin', email: 'maya.lin@failurelens.dev', role: 'Release Approver' },
    { name: 'Devon Patel', email: 'devon.patel@failurelens.dev', role: 'Engineer' },
  ],
  environments: [
    { name: 'checkout-staging-eu1', status: 'Fault Injection Ready', locked: false },
    { name: 'checkout-prod', status: 'Active INC-884', locked: true, lockReason: 'Deploy Freeze' },
  ],
  tokens: [{ id: 'tok-1', maskedValue: 'fl_vscode_9f8a••••••31c2', device: 'MacBook Pro', lastUsed: 'Last used 12m ago for ANL-4092' }],
};
