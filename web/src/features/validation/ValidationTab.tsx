import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { KeyValueList } from '@/components/ui/KeyValueList';
import { EmptyState, QueryView, SourceBadge, UnknownValue } from '@/components/feedback/StateViews';
import { Icon } from '@/components/ui/Icon';
import { useAnalysisContext } from '@/features/analysis/analysisContext';
import { OutcomeBadge } from './OutcomeBadge';
import { useExperimentRuns } from '@/hooks/queries';
import { demoExperimentProgress } from '@/demo/demoData';
import { humanize, OUTCOME_LABELS } from '@/domain/labels';
import type { ExperimentRun } from '@/api/types';
import { formatValue, shortId } from '@/utils/format';
import { cn } from '@/utils/cn';

/** Baseline vs fault side-by-side, using the union of keys from both observation objects. */
function ObservationsTable({ run }: { run: ExperimentRun }) {
  const keys = [...new Set([...Object.keys(run.baseline_observations), ...Object.keys(run.fault_observations)])];
  if (keys.length === 0) return <p className="text-xs italic text-on-surface-muted">No observations recorded (run did not execute).</p>;
  return (
    <table className="w-full text-left text-[13px]">
      <thead>
        <tr className="text-[11px] uppercase tracking-wide text-on-surface-muted">
          <th className="py-1 font-semibold">Metric</th>
          <th className="py-1 font-semibold">Baseline</th>
          <th className="py-1 font-semibold">With fault</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((k) => (
          <tr key={k} className="border-t border-outline-variant">
            <td className="py-1.5">{humanize(k)}</td>
            <td className="py-1.5 font-mono text-xs">{formatValue(run.baseline_observations[k])}</td>
            <td className="py-1.5 font-mono text-xs">{formatValue(run.fault_observations[k])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const STEP_STYLE = {
  done: 'bg-success text-white',
  active: 'bg-primary-container text-white',
  pending: 'bg-surface-container text-on-surface-muted',
  failed: 'bg-error text-white',
};

/** Execution progress. Kept separate from the outcome: a completed run can still be inconclusive. */
function ProgressSteps({ runId }: { runId: string }) {
  const progress = demoExperimentProgress[runId];
  if (!progress) return <UnknownValue reason="the backend does not track run progress yet" />;
  return (
    <ol className="flex flex-wrap gap-2">
      {progress.steps.map((step, i) => (
        <li key={step.label} className="flex items-center gap-1.5 text-xs">
          <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold', STEP_STYLE[step.state])}>
            {step.state === 'done' ? <Icon name="check" size={12} /> : i + 1}
          </span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}

function RunCard({ run, source }: { run: ExperimentRun; source: 'live' | 'demo' }) {
  const { analysis } = useAnalysisContext();
  const hypothesis = analysis.hypotheses.find((h) => h.id === run.hypothesis_id);
  const logs = demoExperimentProgress[run.id]?.logs;
  const activation = run.activation_check;
  const activationVerified = activation.fault_injected === true && activation.proxy_toxic_active !== false;

  return (
    <Card as="article" className="scroll-mt-24">
      <div id={`run-${run.id}`} />
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            Experiment <span className="font-mono text-primary">{shortId(run.id)}</span>
            <OutcomeBadge outcome={run.outcome} />
          </span>
        }
        subtitle={hypothesis ? `Hypothesis: ${hypothesis.scenario}` : `Hypothesis ${shortId(run.hypothesis_id)}`}
        actions={<SourceBadge source={source} />}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div>
            <p className="mb-1 text-xs font-semibold">Configuration & workload</p>
            <KeyValueList data={run.settings_workload} />
            <p className="mt-1 text-xs text-on-surface-muted">
              Tested snapshot <code className="font-mono">{shortId(run.snapshot_id, 20)}</code>
            </p>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold">Execution progress</p>
            <ProgressSteps runId={run.id} />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Fault activation check</p>
            {Object.keys(activation).length === 0 ? (
              <p className="text-xs italic text-on-surface-muted">Not performed.</p>
            ) : (
              <>
                <Badge tone={activationVerified ? 'success' : 'warning'}>{activationVerified ? 'Activation verified' : 'Activation not verified'}</Badge>
                <KeyValueList className="mt-2" data={activation} />
              </>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <p className="mb-1 text-xs font-semibold">Metrics</p>
            <ObservationsTable run={run} />
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="font-semibold">Cleanup</p>
              <Badge tone={run.cleanup_state.includes('clean') ? 'success' : 'neutral'}>{humanize(run.cleanup_state)}</Badge>
            </div>
            <div>
              <p className="font-semibold">Outcome</p>
              <p className="text-on-surface-muted">{OUTCOME_LABELS[run.outcome]?.description ?? 'Unknown'}</p>
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Artifacts</p>
            <KeyValueList data={run.artifact_refs} emptyText="No artifacts stored." />
          </div>
        </div>
      </div>

      {logs && logs.length > 0 && (
        <div className="mt-5">
          <p className="mb-1 text-xs font-semibold">Runner log (tail)</p>
          <pre className="max-h-48 overflow-auto rounded-lg bg-sidebar p-3 font-mono text-[11.5px] leading-5 text-slate-200">{logs.join('\n')}</pre>
        </div>
      )}
    </Card>
  );
}

/**
 * Step 6: staging validation — experiment configuration, progress, logs, metrics and
 * outcome for every run linked to this analysis (GET /experiment_runs?analysis_id=).
 */
export function ValidationTab() {
  const { analysis } = useAnalysisContext();
  const runs = useExperimentRuns({ analysis_id: analysis.id });

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Run a staging experiment</p>
          <p className="text-xs text-on-surface-muted">
            Experiments are executed by the experiment runner (Compose + Toxiproxy) and posted to the backend. Starting a run from the web
            app needs a backend job endpoint, which does not exist yet.
          </p>
        </div>
        <Button variant="secondary" disabled title="Requires a backend experiment job endpoint (not available)">
          <Icon name="play" size={14} /> Start experiment (unavailable)
        </Button>
      </Card>

      <QueryView
        query={runs}
        loadingLabel="Loading experiment runs…"
        isEmpty={(list) => list.length === 0}
        empty={<EmptyState title="No experiment runs recorded for this analysis.">Every hypothesis is Untested until a run is posted to POST /api/v1/experiment_runs.</EmptyState>}
      >
        {(list, source) => (
          <div className="space-y-4">
            {list.map((run) => (
              <RunCard key={run.id} run={run} source={source} />
            ))}
          </div>
        )}
      </QueryView>
    </div>
  );
}
