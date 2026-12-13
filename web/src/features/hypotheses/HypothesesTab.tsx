import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { KeyValueList } from '@/components/ui/KeyValueList';
import { EmptyState, QueryView, SourceBadge } from '@/components/feedback/StateViews';
import { useAnalysisContext } from '@/features/analysis/analysisContext';
import { OutcomeBadge } from '@/features/validation/OutcomeBadge';
import { useExperimentRuns, useHypotheses } from '@/hooks/queries';
import { componentName } from '@/domain/analysisView';
import { humanize, isAiSource } from '@/domain/labels';
import { shortId } from '@/utils/format';

/**
 * Step 4: failure hypotheses with their conditions, source, proposed test and the
 * experiment runs that tested them. `source` is shown verbatim: a manual hypothesis
 * is never labelled AI-generated; AI output is labelled "suspected".
 */
export function HypothesesTab() {
  const { analysis } = useAnalysisContext();
  const hypotheses = useHypotheses(analysis.id);
  const runs = useExperimentRuns({ analysis_id: analysis.id });
  const base = `/analysis/${encodeURIComponent(analysis.id)}`;

  return (
    <QueryView
      query={hypotheses}
      loadingLabel="Loading hypotheses…"
      isEmpty={(list) => list.length === 0}
      empty={<EmptyState title="No failure hypotheses recorded for this analysis.">Hypotheses are created by the analysis bundle or POST /api/v1/hypotheses.</EmptyState>}
    >
      {(list, source) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-on-surface-muted">{list.length} hypothesis record(s) linked to this analysis.</p>
            <SourceBadge source={source} />
          </div>
          {list.map((h, index) => {
            const linkedRuns = runs.data?.data.filter((r) => r.hypothesis_id === h.id) ?? [];
            const isAi = isAiSource(h.source);
            return (
              <Card key={h.id} as="article">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-on-surface-muted">
                      H{index + 1} • {shortId(h.id)} • component <span className="text-primary">{componentName(analysis.components, h.component_id)}</span>
                    </p>
                    <h3 className="mt-1 text-[15px] font-semibold">{h.scenario}</h3>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      From analysis{' '}
                      <Link to={`${base}/overview`} className="font-mono text-primary hover:underline">
                        {shortId(analysis.id)}
                      </Link>
                    </p>
                  </div>
                  <Badge tone={isAi ? 'secondary' : 'neutral'} title="Hypothesis source as recorded by the backend">
                    {isAi ? 'Suspected (AI)' : `Source: ${humanize(h.source)}`}
                  </Badge>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="mb-1 text-xs font-semibold">Conditions</p>
                    <KeyValueList data={h.conditions} />
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold">Proposed test</p>
                    <KeyValueList data={h.proposed_test} />
                  </div>
                </div>
                <div className="mt-4 border-t border-outline-variant pt-3">
                  <p className="mb-2 text-xs font-semibold">Evidence (experiment runs)</p>
                  {runs.isPending && <p className="text-xs text-on-surface-muted">Loading runs…</p>}
                  {runs.isError && <p className="text-xs text-error">Could not load experiment runs.</p>}
                  {runs.data && linkedRuns.length === 0 && <p className="text-xs italic text-on-surface-muted">Untested — no experiment run recorded yet.</p>}
                  <div className="flex flex-wrap gap-2">
                    {linkedRuns.map((r) => (
                      <Link
                        key={r.id}
                        to={`${base}/validation#run-${encodeURIComponent(r.id)}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-2 py-1 text-xs hover:border-primary-container/40"
                      >
                        <span className="font-mono text-primary">{shortId(r.id)}</span>
                        <OutcomeBadge outcome={r.outcome} />
                      </Link>
                    ))}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </QueryView>
  );
}
