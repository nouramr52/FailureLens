import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { ErrorState, LoadingState } from '@/components/feedback/StateViews';
import { Code } from '@/components/ui/KeyValueList';
import { useAnalysisContext } from './analysisContext';
import { useExperimentRuns, useRiskPredictions } from '@/hooks/queries';
import { componentRoles, latestPrediction, lineTotals, normalizeChangedFiles, ROLE_LABEL, type ComponentRole } from '@/domain/analysisView';
import { getAnalysisMeta } from '@/api/services/demoOnlyServices';
import { humanize, outcomeInfo, riskLabelTone } from '@/domain/labels';
import { formatScore, formatValue, pluralize, shortId } from '@/utils/format';
import { ModelAPredictionCard } from '@/features/risk/ModelAPredictionCard';
import { cn } from '@/utils/cn';

const ROLE_STYLE: Record<ComponentRole, string> = {
  modified: 'border-error/50 bg-[#5b1515] text-red-100',
  downstream: 'border-warning/30 bg-warning-container text-amber-200',
  upstream: 'border-primary/30 bg-primary-soft text-sky-200',
  related: 'border-secondary/30 bg-secondary-container text-secondary',
};

const TONE_TEXT = { error: 'text-error', warning: 'text-warning', success: 'text-success', info: 'text-info', neutral: 'text-on-surface', secondary: 'text-secondary' };

/** Analysis overview: status, Model A risk, staging outcome, warnings, change summary, affected components. */
export function OverviewTab() {
  const { analysis } = useAnalysisContext();
  const meta = getAnalysisMeta(analysis.id);
  const predictions = useRiskPredictions({ snapshot_id: analysis.snapshot_id });
  const runs = useExperimentRuns({ analysis_id: analysis.id });
  const prediction = predictions.data ? latestPrediction(predictions.data.data, analysis.snapshot_id) : undefined;
  const latestRun = runs.data?.data.find((r) => r.outcome !== 'not_run') ?? runs.data?.data[0];
  const files = normalizeChangedFiles(analysis.change_set.changed_files);
  const totals = lineTotals(files);
  const roles = componentRoles(analysis);
  const diff = analysis.change_set.diff_details;
  const base = `/analysis/${encodeURIComponent(analysis.id)}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(300px,0.85fr)_minmax(0,1.15fr)] xl:gap-8">
      <div className="min-w-0 space-y-6">
      <Card>
        <CardHeader title="Investigation Pipeline" />
        <ol className="relative space-y-6 border-l border-outline-variant pl-6">
          <PipelineStep index={1} color="bg-accent" titleClass="text-accent" title="Static & Topology Scan">
            <p className="text-lg text-white">{meta ? 'Completed' : 'Recorded'}</p>
            <p className="text-xs text-on-surface-muted">
              {meta
                ? `AST diff + ${analysis.components.length}-service dependency blast radius mapped.`
                : `${pluralize(analysis.components.length, 'component')} and ${pluralize(analysis.relationships.length, 'relationship')} stored by the backend. Job progress is not tracked yet.`}
            </p>
          </PipelineStep>

          <PipelineStep index={2} color="bg-secondary" titleClass="text-secondary" title="Model A (Commit-Defect)" to={`${base}/risk`}>
            {predictions.isPending && <LoadingState className="py-1" />}
            {predictions.isError && <p className="text-sm text-error">Could not load prediction.</p>}
            {predictions.data &&
              (prediction ? (
                <p className={cn('text-lg', TONE_TEXT[riskLabelTone(prediction.predicted_label)])}>
                  {formatScore(prediction.score)} • {humanize(prediction.predicted_label).replace(/ Risk$/, '')}
                </p>
              ) : (
                <p className="text-lg text-on-surface-muted">Unavailable</p>
              ))}
            <p className="text-xs text-on-surface-muted">
              AI prediction only — Production Failure Risk is <strong className="text-on-surface">Unknown</strong>.
            </p>
          </PipelineStep>

          <PipelineStep
            index={3}
            color={latestRun ? DOT_COLOR[outcomeInfo(latestRun.outcome).tone] : 'bg-outline'}
            titleClass={latestRun ? TONE_TEXT[outcomeInfo(latestRun.outcome).tone] : 'text-on-surface-muted'}
            title={`Staging Validation${latestRun ? ` (${shortId(latestRun.id)})` : ''}`}
            to={`${base}/validation`}
          >
            {runs.isPending && <LoadingState className="py-1" />}
            {runs.isError && <p className="text-sm text-error">Could not load experiment runs.</p>}
            {runs.data &&
              (latestRun ? (
                <>
                  <p className={cn('font-mono text-[15px] uppercase', TONE_TEXT[outcomeInfo(latestRun.outcome).tone])}>{latestRun.outcome}</p>
                  <p className="text-xs text-on-surface-muted">{meta?.stagingSummary ?? outcomeInfo(latestRun.outcome).description}</p>
                </>
              ) : (
                <>
                  <p className="text-lg text-on-surface-muted">Not run</p>
                  <p className="text-xs text-on-surface-muted">No ExperimentRun is linked to this analysis.</p>
                </>
              ))}
          </PipelineStep>
        </ol>
      </Card>

      {/* Model A card (milestone requirement: score, threshold, label, version + limitation). */}
      {predictions.data && (
        <ModelAPredictionCard
          compact
          prediction={prediction}
          source={predictions.data.source}
          snapshotId={analysis.snapshot_id}
          detailsTo={`${base}/risk`}
        />
      )}
      </div>

      <div className="min-w-0 space-y-6">
        {analysis.warnings.length > 0 && (
          <div role="note" className="rounded-2xl border border-warning/40 bg-warning-container/80 px-6 py-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-warning">
              <Icon name="warning" size={18} /> Important Warnings
            </p>
            <ul className="mt-2 space-y-1 pl-7 text-sm leading-6 text-amber-200">
              {analysis.warnings.map((w, i) => (
                <li key={i}>{formatValue(w)}</li>
              ))}
              <li>
                Production failure risk score is <strong className="text-white">Unknown</strong>.
              </li>
            </ul>
          </div>
        )}
        {(predictions.isError || runs.isError) && (
          <ErrorState error={predictions.error ?? runs.error} onRetry={() => { void predictions.refetch(); void runs.refetch(); }} />
        )}

        <section className="border-l-2 border-primary-container pl-6">
          <h2 className="font-display text-[17px] font-medium text-white">Change Summary</h2>
          <p className="mt-1 font-mono text-xs text-on-surface-muted">
            {shortId(analysis.change_set.base_commit, 7)} → {shortId(analysis.change_set.head_commit, 7)} • snapshot {shortId(analysis.snapshot.id, 24)}
          </p>
          {typeof diff.parameter === 'string' && diff.old_value !== undefined && (
            <SettingChange
              parameter={diff.parameter}
              oldValue={withUnit(diff.parameter, diff.old_value)}
              newValue={withUnit(diff.parameter, diff.new_value)}
            />
          )}
          <p className="mt-2 text-sm leading-6 text-on-surface-muted">
            Commit <Code className="text-accent">{shortId(analysis.change_set.head_commit, 7)}</Code> modifies{' '}
            {files.length > 0
              ? files.map((f, i) => (
                  <span key={f.path}>
                    {i > 0 && (i === files.length - 1 ? ' and ' : ', ')}
                    <Code className="text-white">{f.path.split('/').pop()}</Code>
                  </span>
                ))
              : 'no recorded files'}
            {totals && (
              <>
                {' '}
                (+{totals.additions} / -{totals.deletions} lines)
              </>
            )}
            .
          </p>
          {analysis.reasons.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-on-surface-muted">
              {analysis.reasons.map((r, i) => (
                <li key={i}>{formatValue(r)}</li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[17px] font-medium text-white">Affected Components ({analysis.components.length})</h2>
            <Link to={`${base}/dependencies`} className="text-xs font-semibold text-primary hover:underline">
              View dependency graph
            </Link>
          </div>
          {analysis.components.length === 0 ? (
            <p className="mt-2 text-xs italic text-on-surface-muted">No components were mapped for this change.</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {analysis.components.map((c) => {
                const role = roles.get(c.id) ?? 'related';
                const kind = (c.path_mapping as { kind?: unknown }).kind;
                return (
                  <span key={c.id} className={cn('rounded-full border px-3.5 py-1 font-mono text-xs', ROLE_STYLE[role])} title={ROLE_LABEL[role]}>
                    {c.name} ({typeof kind === 'string' ? humanize(kind) : ROLE_LABEL[role]})
                  </span>
                );
              })}
            </div>
          )}
          <p className="mt-4 text-xs text-on-surface-muted">
            {pluralize(analysis.hypotheses.length, 'failure hypothesis', 'failure hypotheses')} recorded •{' '}
            <Link to={`${base}/hypotheses`} className="font-semibold text-primary hover:underline">
              Review hypotheses
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

/** Adds " ms" to bare numbers when the setting name says it is in milliseconds (e.g. PAYMENT_GATEWAY_MS). */
function withUnit(parameter: string, value: unknown): string {
  const text = formatValue(value);
  return typeof value === 'number' && (/_ms$/i.test(parameter) || /Ms$/.test(parameter)) ? `${text} ms` : text;
}

/** Old → new value of the setting the commit changed (e.g. Checkout timeout 5000ms → 1000ms). */
function SettingChange({ parameter, oldValue, newValue }: { parameter: string; oldValue: string; newValue: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-outline-variant bg-surface-low px-4 py-3" aria-label={`${parameter} changed from ${oldValue} to ${newValue}`}>
      <Code className="text-white">{parameter}</Code>
      <span className="text-xs text-on-surface-muted">Old</span>
      <span className="font-mono text-base text-on-surface line-through decoration-on-surface-muted/60">{oldValue}</span>
      <Icon name="arrowRight" size={16} className="text-on-surface-muted" />
      <span className="text-xs text-on-surface-muted">New</span>
      <span className="font-mono text-base font-semibold text-warning">{newValue}</span>
    </div>
  );
}

const DOT_COLOR = { error: 'bg-error', warning: 'bg-warning', success: 'bg-success', info: 'bg-info', neutral: 'bg-outline', secondary: 'bg-secondary' };

/** One numbered step of the vertical "Investigation Pipeline" timeline. */
function PipelineStep({
  index,
  title,
  color,
  titleClass,
  to,
  children,
}: {
  index: number;
  title: string;
  color: string;
  titleClass: string;
  to?: string;
  children: ReactNode;
}) {
  const heading = (
    <span className={cn('text-xs font-semibold uppercase tracking-wide', titleClass)}>
      {index}. {title}
    </span>
  );
  return (
    <li className="relative space-y-1">
      <span className={cn('absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-surface-bright', color)} aria-hidden="true" />
      {to ? (
        <Link to={to} className="hover:underline">
          {heading}
        </Link>
      ) : (
        heading
      )}
      {children}
    </li>
  );
}
