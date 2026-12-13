/**
 * Building blocks of the Dashboard page. Each receives already-loaded data; the page
 * decides loading/error states.
 */
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Analysis, Hypothesis, Project, RiskPrediction } from '@/api/types';
import type { ActivityItem, Incident, StagingQueueItem } from '@/domain/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge, IdChip } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { Icon } from '@/components/ui/Icon';
import { GRAPH_TONES, type GraphTone } from '@/components/graph/graphTheme';
import { EmptyState, SourceBadge } from '@/components/feedback/StateViews';
import { RiskBadge, RiskValue } from '@/features/risk/RiskBadge';
import { analysisDisplayId, analysisTitle, commitLabel, componentRoles, latestPrediction, normalizeChangedFiles, ROLE_LABEL, type ComponentRole } from '@/domain/analysisView';
import { getAnalysisMeta } from '@/api/services/demoOnlyServices';
import { demoProjectDescriptions, demoProjectServiceCounts } from '@/demo/demoData';
import { humanize, isAiSource, outcomeInfo, riskLabelTone } from '@/domain/labels';
import { formatScore, pluralize, shortId, timeAgo } from '@/utils/format';
import { cn } from '@/utils/cn';

const ROLE_TONE: Record<ComponentRole, GraphTone> = { modified: 'error', downstream: 'warning', upstream: 'info', related: 'neutral' };
const TONE_TEXT = { error: 'text-error', warning: 'text-warning', success: 'text-success', info: 'text-info', neutral: 'text-on-surface-muted', secondary: 'text-secondary' };

/** A hypothesis is labelled AI-generated only when the backend source says so (team rule). */
const isAiHypothesis = (h: Hypothesis) => isAiSource(h.source);

// ---------------------------------------------------------------------------
// Reliability constellation (blast-radius topology of the latest analysis)
// ---------------------------------------------------------------------------

const VB = { w: 640, h: 380, cx: 320, cy: 190 };

/**
 * Radial "constellation": the latest analysis' project in the centre (Model A score
 * as reported by the backend), each mapped component orbiting it, coloured by its
 * role in the change. Selecting a node shows its details in the focus line.
 */
export function ReliabilityConstellation({ analysis, prediction }: { analysis: Analysis; prediction?: RiskPrediction }) {
  const roles = componentRoles(analysis);
  const [focusId, setFocusId] = useState<string | null>(null);
  const meta = getAnalysisMeta(analysis.id);
  const components = analysis.components.slice(0, 10);
  const focus = components.find((c) => c.id === focusId);
  const centerTone = GRAPH_TONES[prediction ? (riskLabelTone(prediction.predicted_label) as GraphTone) : 'neutral'];
  const projectLabel = meta?.projectLabel ?? shortId(analysis.project_id);

  return (
    <div className="min-w-0">
      {components.length === 0 ? (
        <EmptyState title="No components mapped for the latest analysis." className="my-6" />
      ) : (
        <svg viewBox={`0 0 ${VB.w} ${VB.h}`} className="mx-auto block h-auto w-full max-w-[680px]" role="group" aria-label="Blast-radius topology of the latest analysis">
          <circle cx={VB.cx} cy={VB.cy} r={150} fill="none" stroke="#1e2a44" strokeDasharray="3 6" />
          <circle cx={VB.cx} cy={VB.cy} r={92} fill="none" stroke="#1e2a44" />
          {components.map((c, i) => {
            const angle = (-90 + (360 / components.length) * i + 35) * (Math.PI / 180);
            const x = VB.cx + Math.cos(angle) * 230;
            const y = VB.cy + Math.sin(angle) * 132;
            const tone = GRAPH_TONES[ROLE_TONE[roles.get(c.id) ?? 'related']];
            const mx = (VB.cx + x) / 2 + Math.sin(angle) * 30;
            const my = (VB.cy + y) / 2 - Math.cos(angle) * 30;
            return (
              <path key={`e-${c.id}`} d={`M${VB.cx} ${VB.cy} Q ${mx} ${my} ${x} ${y}`} fill="none" stroke={tone.stroke} strokeOpacity={0.8} strokeWidth={1.8} strokeDasharray="6 6" className="animate-dash" />
            );
          })}

          {/* Centre: project + Model A score exactly as recorded (or Unknown). */}
          <circle cx={VB.cx} cy={VB.cy} r={62} fill="none" stroke={centerTone.stroke} strokeOpacity={0.5} className="origin-center animate-pulse-ring [transform-box:fill-box]" />
          <circle cx={VB.cx} cy={VB.cy} r={56} fill="#0b1222" stroke="#1e2a44" strokeWidth={6} />
          <circle cx={VB.cx} cy={VB.cy} r={46} fill={centerTone.fill} />
          <text x={VB.cx} y={VB.cy + 2} textAnchor="middle" fontSize="22" fill="#ffffff" fontFamily="Red Hat Display, sans-serif">
            {prediction ? `${Math.round(prediction.score * 100)}%` : '?'}
          </text>
          <text x={VB.cx} y={VB.cy + 20} textAnchor="middle" fontSize="10" fill="#22d3ee" fontFamily="Source Code Pro, monospace">
            {projectLabel.length > 18 ? `${projectLabel.slice(0, 17)}…` : projectLabel}
          </text>

          {components.map((c, i) => {
            const angle = (-90 + (360 / components.length) * i + 35) * (Math.PI / 180);
            const x = VB.cx + Math.cos(angle) * 230;
            const y = VB.cy + Math.sin(angle) * 132;
            const role = roles.get(c.id) ?? 'related';
            const tone = GRAPH_TONES[ROLE_TONE[role]];
            const selected = c.id === focusId;
            return (
              <g
                key={c.id}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${c.name}: ${ROLE_LABEL[role]}`}
                onClick={() => setFocusId(selected ? null : c.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFocusId(selected ? null : c.id);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                <circle cx={x} cy={y} r={selected ? 46 : 42} fill={tone.fill} stroke={tone.stroke} strokeWidth={selected ? 3 : 2} className="transition-all" />
                <text x={x} y={y - 1} textAnchor="middle" fontSize="10" fill={tone.text} fontFamily="Source Code Pro, monospace">
                  {c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name}
                </text>
                <text x={x} y={y + 13} textAnchor="middle" fontSize="9.5" fill={tone.sub}>
                  {ROLE_LABEL[role]}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      <div className="mt-2 border-t border-outline-variant pt-3">
        <p className="font-mono text-xs leading-5 text-accent">
          {focus ? (
            <>
              Focus: {focus.name} — {ROLE_LABEL[roles.get(focus.id) ?? 'related']} • kind {humanize(String((focus.path_mapping as { kind?: unknown }).kind ?? 'unknown'))} •{' '}
              <Link to={`/analysis/${encodeURIComponent(analysis.id)}/dependencies`} className="underline">
                open dependency graph
              </Link>
            </>
          ) : (
            <>
              Focus: {projectLabel} — Model A: {prediction ? `${formatScore(prediction.score)} (${humanize(prediction.predicted_label)})` : 'Unknown'} •{' '}
              {pluralize(analysis.components.length, 'component')} in blast radius
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-on-surface-muted">Select any node to inspect • red = modified, amber = downstream, blue = upstream</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Latest analysis hero
// ---------------------------------------------------------------------------

export function LatestAnalysisHero({ analysis, latestRun }: { analysis: Analysis; latestRun?: StagingQueueItem }) {
  const meta = getAnalysisMeta(analysis.id);
  const aiCount = analysis.hypotheses.filter(isAiHypothesis).length;
  const otherCount = analysis.hypotheses.length - aiCount;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <IdChip>{analysisDisplayId(analysis)}</IdChip>
          {aiCount > 0 && <Badge tone="secondary">{pluralize(aiCount, 'Suspected AI Hypothesis', 'Suspected AI Hypotheses')}</Badge>}
          {otherCount > 0 && <Badge tone="neutral">{pluralize(otherCount, 'Manual Hypothesis', 'Manual Hypotheses')}</Badge>}
          {meta ? (
            <Badge tone="warning">{meta.releaseStatus}</Badge>
          ) : (
            <Badge tone="neutral" title="The backend does not store release status yet">
              Release status unknown
            </Badge>
          )}
        </div>
        <h2 className="font-display text-xl font-medium leading-snug text-white sm:text-[22px]">{analysisTitle(analysis).split(' • ').pop()}</h2>
        <p className="text-[13px] text-on-surface-muted">
          Commit <code className="font-mono text-accent">{commitLabel(analysis)}</code> • {meta?.trigger ?? `recorded ${timeAgo(analysis.created_at)}`}
          {latestRun && (
            <>
              {' '}
              • Staging{' '}
              <code className={cn('font-mono', latestRun.outcome ? TONE_TEXT[outcomeInfo(latestRun.outcome).tone] : 'text-on-surface')}>
                {shortId(latestRun.id)}: {(latestRun.outcome ?? latestRun.progress).toUpperCase()}
              </code>
            </>
          )}
        </p>
      </div>
      <ButtonLink to={`/analysis/${encodeURIComponent(analysis.id)}`} className="w-full sm:w-auto">
        <Icon name="bolt" size={15} /> Open Investigation
      </ButtonLink>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Right column: risk signals, evidence links, activity stream
// ---------------------------------------------------------------------------

function SignalTile({ label, value, tone, title }: { label: string; value: string; tone: keyof typeof TONE_TEXT; title?: string }) {
  return (
    <div
      title={title}
      className={cn('min-w-0 rounded-xl border bg-surface-low px-3 py-2.5', tone === 'error' ? 'border-error/50' : 'border-outline-variant')}
    >
      <p className="truncate text-xs text-on-surface-muted">{label}</p>
      <p className={cn('mt-0.5 truncate font-display text-xl', TONE_TEXT[tone])}>{value}</p>
    </div>
  );
}

/** Model A vs production risk vs latest staging outcome — side by side, never merged. */
export function RiskSignals({ prediction, latestRun }: { prediction?: RiskPrediction; latestRun?: StagingQueueItem }) {
  const runTone = latestRun?.outcome ? outcomeInfo(latestRun.outcome).tone : 'neutral';
  return (
    <section aria-labelledby="signals-heading" className="border-l-2 border-secondary pl-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="signals-heading" className="font-display text-[17px] font-medium text-white">
          Risk &amp; Evidence Signals
        </h2>
        <span className="font-mono text-xs text-secondary">Model A vs Staging</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <SignalTile
          label="Model A"
          value={prediction ? formatScore(prediction.score) : 'Unknown'}
          tone={prediction ? (riskLabelTone(prediction.predicted_label) === 'error' ? 'warning' : riskLabelTone(prediction.predicted_label)) : 'neutral'}
          title="Commit-defect baseline score from the backend"
        />
        <SignalTile label="Prod Risk" value="Unknown" tone="neutral" title="No model estimates production failure risk yet" />
        <SignalTile
          label={latestRun ? shortId(latestRun.id) : 'Staging'}
          value={latestRun ? (latestRun.outcome ? outcomeInfo(latestRun.outcome).label : humanize(latestRun.progress)) : 'Not run'}
          tone={runTone === 'error' || runTone === 'warning' ? 'error' : runTone}
          title="Latest experiment outcome as recorded"
        />
      </div>
    </section>
  );
}

function EvidenceRow({ heading, children, to, action }: { heading: string; children: ReactNode; to: string; action: string }) {
  return (
    <li className="flex items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-on-surface">{heading}</p>
        <div className="mt-1.5 truncate font-mono text-xs">{children}</div>
      </div>
      <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
        {action} <Icon name="arrowRight" size={13} />
      </Link>
    </li>
  );
}

/** Shortcuts into the workflow: latest changes → staging → open incident. */
export function EvidenceLinks({
  analysis,
  latestRun,
  openIncident,
}: {
  analysis?: Analysis;
  latestRun?: StagingQueueItem;
  openIncident?: Incident;
}) {
  const files = analysis ? normalizeChangedFiles(analysis.change_set.changed_files) : [];
  const base = analysis ? `/analysis/${encodeURIComponent(analysis.id)}` : '/analyses';
  return (
    <Card className="p-0 sm:p-0">
      <ul className="divide-y divide-outline-variant">
        <EvidenceRow heading="Recent Code Changes" to={analysis ? `${base}/changes` : '/analyses'} action="Inspect">
          {files.length === 0 ? (
            <span className="text-on-surface-muted">No changed files recorded</span>
          ) : (
            <span className="text-accent">
              {files
                .slice(0, 2)
                .map((f) => `${f.path.split('/').pop()}${f.additions !== null ? ` (+${f.additions}/-${f.deletions})` : ''}`)
                .join(' • ')}
            </span>
          )}
        </EvidenceRow>
        <EvidenceRow heading="Staging Experiment" to={analysis ? `${base}/validation` : '/analyses'} action="Results">
          {latestRun ? (
            <span className={latestRun.outcome ? TONE_TEXT[outcomeInfo(latestRun.outcome).tone] : 'text-on-surface'}>
              {shortId(latestRun.id)} • {(latestRun.outcome ?? latestRun.progress).toUpperCase()}
            </span>
          ) : (
            <span className="text-on-surface-muted">No experiment run recorded</span>
          )}
        </EvidenceRow>
        <EvidenceRow heading="Open Production Incident" to={openIncident ? `/incidents/${encodeURIComponent(openIncident.id)}/diagnosis` : '/incidents'} action="Diagnose">
          {openIncident ? (
            <span className="text-error">
              {openIncident.id} ({openIncident.severity}) • {openIncident.environment} {openIncident.title}
            </span>
          ) : (
            <span className="text-on-surface-muted">No open incidents</span>
          )}
        </EvidenceRow>
      </ul>
    </Card>
  );
}

const ACTIVITY_STYLE: Record<ActivityItem['icon'], { label: string; dot: string; text: string }> = {
  experiment: { label: 'Staging', dot: 'bg-accent', text: 'text-accent' },
  ai: { label: 'AI Hypothesis', dot: 'bg-secondary', text: 'text-secondary' },
  code: { label: 'Code', dot: 'bg-primary', text: 'text-primary' },
};

export function ActivityStream({ items, source }: { items: ActivityItem[]; source: 'live' | 'demo' }) {
  return (
    <Card>
      <CardHeader title="Activity Stream" actions={<SourceBadge source={source} />} />
      <ol className="relative space-y-4 border-l border-outline-variant pl-5">
        {items.map((item) => {
          const style = ACTIVITY_STYLE[item.icon];
          return (
            <li key={item.text} className="relative text-[13px]">
              <span className={cn('absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full', style.dot)} aria-hidden="true" />
              <p className="text-on-surface">
                <strong className={cn('font-semibold', style.text)}>{style.label}:</strong> {item.text}
              </p>
              <p className="text-xs text-on-surface-muted">{item.ago}</p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Projects and recent analyses (below the fold)
// ---------------------------------------------------------------------------

export function ProjectCards({
  projects,
  analyses,
  predictions,
}: {
  projects: Project[];
  analyses: Analysis[];
  predictions: RiskPrediction[];
}) {
  if (projects.length === 0)
    return <EmptyState title="No projects yet.">Projects are created with POST /api/v1/projects (see backend/examples).</EmptyState>;
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => {
        const latest = analyses.find((a) => a.project_id === project.id);
        const prediction = latest ? latestPrediction(predictions, latest.snapshot_id) : undefined;
        const description = demoProjectDescriptions[project.id] ?? project.repo_url;
        const services = demoProjectServiceCounts[project.id];
        return (
          <Card key={project.id} as="article" className="flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold">{project.name}</h3>
              <RiskBadge prediction={prediction} />
            </div>
            <p className="mt-1 flex-1 break-words text-xs text-on-surface-muted">{description}</p>
            <div className="mt-4 flex items-center justify-between border-t border-outline-variant pt-3 text-xs text-on-surface-muted">
              {latest ? (
                <Link to={`/analysis/${encodeURIComponent(latest.id)}`} className="font-mono text-primary hover:underline">
                  {analysisDisplayId(latest)}
                </Link>
              ) : (
                <span>No analyses yet</span>
              )}
              <span>
                {services !== undefined
                  ? `${services} services mapped`
                  : pluralize(analyses.filter((a) => a.project_id === project.id).length, 'analysis', 'analyses')}
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function RecentAnalysesTable({ analyses, predictions }: { analyses: Analysis[]; predictions: RiskPrediction[] }) {
  const navigate = useNavigate();
  if (analyses.length === 0)
    return <EmptyState title="No analyses recorded yet.">Person 3's analysis command posts them to POST /api/v1/analyses.</EmptyState>;
  return (
    <DataTable
      caption="Recent analyses"
      rows={analyses.slice(0, 8)}
      rowKey={(a) => a.id}
      onRowClick={(a) => navigate(`/analysis/${encodeURIComponent(a.id)}`)}
      columns={[
        { key: 'id', header: 'ID', render: (a) => <span className="font-mono text-xs text-primary">{analysisDisplayId(a)}</span> },
        {
          key: 'project',
          header: 'Project & Commit',
          render: (a) => {
            const meta = getAnalysisMeta(a.id);
            const summary = a.change_set.diff_details?.summary;
            return (
              <div>
                <p className="font-semibold">{meta?.projectLabel ?? shortId(a.project_id)}</p>
                <p className="font-mono text-[11px] text-on-surface-muted">
                  {commitLabel(a)} • {typeof summary === 'string' ? summary : humanize(a.change_set.change_kind)}
                </p>
              </div>
            );
          },
        },
        { key: 'risk', header: 'Model A Risk', render: (a) => <RiskValue prediction={latestPrediction(predictions, a.snapshot_id)} /> },
        {
          key: 'status',
          header: 'Status',
          render: (a) => {
            const meta = getAnalysisMeta(a.id);
            if (!meta) return <span className="text-xs text-on-surface-muted" title="The backend does not store release status yet">Unknown</span>;
            const tone = meta.releaseStatus.startsWith('Approved') ? 'success' : meta.releaseStatus.startsWith('Awaiting') ? 'warning' : 'neutral';
            return <Badge tone={tone}>{meta.releaseStatus}</Badge>;
          },
        },
      ]}
    />
  );
}

