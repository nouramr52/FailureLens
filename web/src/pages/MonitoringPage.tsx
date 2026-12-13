import { Link } from 'react-router-dom';
import { PageBody, PageHeader, ScenarioPill } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LineChart } from '@/components/ui/LineChart';
import { NodeGraph, type GraphNode } from '@/components/graph/NodeGraph';
import { layeredLayout } from '@/components/graph/layout';
import type { GraphTone } from '@/components/graph/graphTheme';
import { DemoDataBadge, QueryView } from '@/components/feedback/StateViews';
import { WorkflowNav } from '@/features/analysis/WorkflowNav';
import { useMonitoring } from '@/hooks/queries';
import { useActiveAnalysis } from '@/hooks/useActiveAnalysis';
import type { MonitoringOverview, ServiceHealth } from '@/domain/types';
import { cn } from '@/utils/cn';

const HEALTH: Record<ServiceHealth['status'], { label: string; tone: GraphTone }> = {
  healthy: { label: 'Healthy', tone: 'success' },
  degraded: { label: 'Degraded', tone: 'error' },
  high_tail: { label: 'High Tail', tone: 'warning' },
  down: { label: 'Down', tone: 'error' },
  unknown: { label: 'Unknown', tone: 'neutral' },
};

const LOG_COLORS = { INFO: 'text-slate-300', DEBUG: 'text-slate-400', WARN: 'text-amber-300', ERROR: 'text-red-300' };

const GRAPH = { width: 860, height: 300, nodeWidth: 190, nodeHeight: 72 };

/** Service topology: node colour = health; edge colour = health of the service being called. */
function ServiceTopology({ monitoring }: { monitoring: MonitoringOverview }) {
  const positions = layeredLayout(
    monitoring.services.map((s) => s.name),
    monitoring.topology,
    { width: GRAPH.width, height: GRAPH.height, nodeWidth: GRAPH.nodeWidth, nodeHeight: GRAPH.nodeHeight },
  );
  const status = new Map(monitoring.services.map((s) => [s.name, s.status]));
  const nodes: GraphNode[] = monitoring.services.map((s) => ({
    id: s.name,
    ...positions.get(s.name)!,
    w: GRAPH.nodeWidth,
    h: GRAPH.nodeHeight,
    title: s.name,
    subtitle: [HEALTH[s.status].label, s.headline].filter(Boolean).join(' • '),
    tone: HEALTH[s.status].tone,
    mono: true,
    label: `${s.name}: ${HEALTH[s.status].label}. ${s.summary}`,
  }));
  return (
    <NodeGraph
      ariaLabel={`Service topology for ${monitoring.environment}`}
      width={GRAPH.width}
      height={GRAPH.height}
      nodes={nodes}
      edges={monitoring.topology.map((e) => {
        const tone = HEALTH[status.get(e.to) ?? 'unknown'].tone;
        return { ...e, tone: tone === 'error' ? 'info' : tone, dashed: true, animated: tone !== 'success' };
      })}
    />
  );
}

/**
 * Step 8: production monitoring — service topology, error rate, latency, alerts,
 * evidence bundles and logs. The backend has no telemetry endpoint yet, so the whole
 * page is DEMO DATA (src/demo/demoData.ts → demoMonitoring).
 */
export function MonitoringPage() {
  const monitoring = useMonitoring();
  const { activeAnalysisId } = useActiveAnalysis();

  return (
    <>
      <PageHeader
        title="Production Service-Health Topology & Telemetry"
        subtitle="Correlating live service topology, latency thresholds, active alerts, and evidence bundles"
        actions={monitoring.data && <ScenarioPill>DEMO DATA • {monitoring.data.data.environment}</ScenarioPill>}
      />
      <PageBody>
        <QueryView query={monitoring} loadingLabel="Loading telemetry…">
          {(m) => (
            <>
              <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
                <Card className="min-w-0">
                  <CardHeader
                    title="Service Health Topology"
                    subtitle="No telemetry endpoint exists in the backend yet; values are illustrative."
                    actions={<DemoDataBadge />}
                  />
                  <ServiceTopology monitoring={m} />
                  <ul className="mt-3 grid gap-x-6 gap-y-1 text-xs text-on-surface-muted sm:grid-cols-2">
                    {m.services.map((s) => (
                      <li key={s.name}>
                        <span className="font-mono text-on-surface">{s.name}</span> — {s.summary}
                      </li>
                    ))}
                  </ul>
                </Card>

                <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
                  {m.alerts.map((a) => (
                    <article key={a.id} className="rounded-2xl border border-error/50 bg-[#1a0d12] p-5 shadow-card">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-error">{a.id} • Active alert</p>
                        {a.incidentId && (
                          <Link
                            to={`/incidents/${encodeURIComponent(a.incidentId)}`}
                            className="rounded-md bg-error px-2.5 py-1 text-xs font-semibold text-[#3a0b0b] transition-colors hover:bg-red-300"
                          >
                            Investigate
                          </Link>
                        )}
                      </div>
                      <h2 className="mt-2 text-[15px] font-semibold text-white">{a.title}</h2>
                      <p className="mt-1 text-xs text-on-surface-muted">
                        Triggered {a.triggeredAgo}
                        {a.incidentId && <> • Linked to {a.incidentId}</>}
                      </p>
                    </article>
                  ))}
                  {m.evidenceBundles.map((b) => (
                    <article key={b.id} className="rounded-2xl border border-accent/40 bg-[#07161d] p-5 shadow-card">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-mono text-[11px] tracking-wider text-accent">{b.id}</p>
                        <Badge tone="success">{b.verification}</Badge>
                      </div>
                      <p className="mt-2 text-[13px] text-on-surface">
                        {b.contents.join(' + ')} {b.attachedTo ? <>attached to {b.attachedTo}</> : <>captured</>}
                      </p>
                      <p className="mt-1 text-xs text-on-surface-muted">Captured {b.capturedAgo}</p>
                    </article>
                  ))}
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card className="min-w-0">
                  <CardHeader
                    title="HTTP 5xx Error Rate (%)"
                    subtitle={`Last 60m • ${m.environment}`}
                    actions={<span className="font-display text-2xl font-medium text-error">{m.errorRate.current}</span>}
                  />
                  <LineChart series={m.errorRate.series} unit="%" ariaLabel="HTTP 5xx error rate over the last 60 minutes" />
                </Card>
                <Card className="min-w-0">
                  <CardHeader
                    title="Gateway Latency p95 / p99"
                    subtitle={`Cyan: p99 • Blue: p95${m.latency.threshold ? ` • Dashed: ${m.latency.threshold.label}` : ''}`}
                    actions={<span className="font-display text-2xl font-medium text-accent">{m.latency.current}</span>}
                  />
                  <LineChart series={m.latency.series} unit="ms" threshold={m.latency.threshold} ariaLabel="Gateway latency p95 and p99" />
                </Card>
              </div>

              <section aria-label="Correlated trace and log stream" className="rounded-2xl border border-outline-variant bg-sidebar p-5 shadow-card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span className="text-on-surface-muted">{m.environment} • Correlated Trace &amp; Log Stream</span>
                  <span className="text-accent">{m.resources}</span>
                </div>
                <div className="overflow-x-auto font-mono text-[12px] leading-6 text-slate-200">
                  {m.logs.map((l) => (
                    <p key={l.time + l.message} className="whitespace-pre">
                      {l.time} <span className={cn(LOG_COLORS[l.level])}>{l.level.padEnd(5)}</span> {l.service}: {l.message}
                    </p>
                  ))}
                </div>
              </section>
            </>
          )}
        </QueryView>
        <WorkflowNav
          previous={activeAnalysisId ? { to: `/analysis/${encodeURIComponent(activeAnalysisId)}/release`, label: 'Release Decision' } : undefined}
          next={{ to: '/incidents', label: 'Incident Investigation' }}
        />
      </PageBody>
    </>
  );
}
