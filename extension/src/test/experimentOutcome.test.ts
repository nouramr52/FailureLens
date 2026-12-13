/**
 * Unit tests for the not_run correction (no VS Code needed):
 *   npx tsc -p . --outDir <dir>  then  node --test <dir>/test/experimentOutcome.test.js
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  containerExperimentOutcome,
  NO_DOCKER_REASON,
  NO_EXPERIMENT_ENVIRONMENT_REASON,
  testRunDisposition
} from '../services/experimentOutcome';

test('no Docker -> not_run with the reason (no fake Confirmed/Rejected)', () => {
  const result = containerExperimentOutcome(false, 1000, 1250);
  assert.equal(result.outcome, 'not_run');
  assert.equal(result.reason, NO_DOCKER_REASON);
  assert.equal(result.durationMs, 250);
});

test('Docker running but no experiment environment -> still not_run (echo check is not an experiment)', () => {
  const result = containerExperimentOutcome(true, 0, 10);
  assert.equal(result.outcome, 'not_run');
  assert.equal(result.reason, NO_EXPERIMENT_ENVIRONMENT_REASON);
});

test('container helper never returns an executed outcome', () => {
  for (const docker of [true, false]) {
    assert.ok(!['observed', 'not_observed', 'inconclusive'].includes(containerExperimentOutcome(docker, 0).outcome));
  }
});

test('test runs where nothing executed are not saved as evidence', () => {
  assert.equal(testRunDisposition({ notRun: true }), 'not_run');
  assert.equal(testRunDisposition({ runnerMissing: true }), 'not_run');
  assert.equal(testRunDisposition({ cancelled: true }), 'cancelled');
  assert.equal(testRunDisposition({}), 'executed');
});
