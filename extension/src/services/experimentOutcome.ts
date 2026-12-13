/**
 * Honest experiment outcomes for the extension (Person 1 correction).
 *
 * Before this fix the extension invented validation evidence:
 *   - with Docker stopped it printed fake container logs and returned "Confirmed" or
 *     "Rejected" based on the hypothesis ID;
 *   - with Docker running it ran `docker run alpine echo ...` and reported that echo as
 *     a successful experiment;
 *   - "replay root cause" always reported a verified reproduction.
 *
 * Rules now (same four outcomes as the backend's ExperimentOutcome enum):
 *   - No Docker, or no experiment environment (Person 4's Compose + Toxiproxy setup)
 *     -> `not_run`, with the reason. Nothing executed, so nothing is concluded.
 *   - A container liveness check is NOT an experiment -> still `not_run`.
 *   - Only Person 4's runner can produce observed / not_observed / inconclusive.
 *
 * This file has no `vscode` import so it can be unit-tested with plain Node.
 */

export type ExperimentOutcome = 'observed' | 'not_observed' | 'inconclusive' | 'not_run';

/** Result of asking the extension to run an experiment or replay in a container. */
export interface ContainerExperimentResult {
  outcome: ExperimentOutcome;
  /** Why the outcome is what it is (always set for `not_run`). */
  reason: string;
  durationMs: number;
}

export const NO_DOCKER_REASON =
  'Docker is not available, so no container experiment was executed.';

export const NO_EXPERIMENT_ENVIRONMENT_REASON =
  'Docker is available, but no experiment environment is configured (Checkout + Payment + fault injection). ' +
  'A container liveness check is not an experiment, so no result was recorded.';

/**
 * Outcome for a container experiment requested from the extension. The extension has no
 * experiment runner of its own, so every path is `not_run`. Only the reason differs.
 * When Person 4's runner exists, call it here and return its recorded outcome instead.
 */
export function containerExperimentOutcome(dockerAvailable: boolean, startedAt: number, now = Date.now()): ContainerExperimentResult {
  return {
    outcome: 'not_run',
    reason: dockerAvailable ? NO_EXPERIMENT_ENVIRONMENT_REASON : NO_DOCKER_REASON,
    durationMs: Math.max(0, now - startedAt)
  };
}

/** Minimal view of a local test-run result (see DockerExecutionResult). */
export interface TestRunLike {
  notRun?: boolean;
  runnerMissing?: boolean;
  cancelled?: boolean;
}

/**
 * Decides whether a local test run produced evidence that may be saved.
 *   - 'not_run'   : nothing executed (no workspace, no tests, runner missing) -> save NOT_RUN, never Confirmed/Rejected
 *   - 'cancelled' : the user stopped it -> save nothing
 *   - 'executed'  : real test output exists -> the caller may store the measured result
 */
export function testRunDisposition(result: TestRunLike): 'not_run' | 'cancelled' | 'executed' {
  if (result.cancelled) {
    return 'cancelled';
  }
  if (result.notRun || result.runnerMissing) {
    return 'not_run';
  }
  return 'executed';
}
