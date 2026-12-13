import { Link, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { PageBody, ScenarioPill } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { RouteTabs } from '@/components/ui/Tabs';
import { EmptyState, ErrorState, LoadingState, QueryView } from '@/components/feedback/StateViews';
import { WorkflowNav } from '@/features/analysis/WorkflowNav';
import { INCIDENT_TABS } from '@/features/incidents/incidentContext';
import { useIncident, useIncidents } from '@/hooks/queries';
import { INCIDENT_STATUS_LABEL, SEVERITY_TONE } from '@/domain/labels';
import type { Incident } from '@/domain/types';
import { cn } from '@/utils/cn';

const SEVERITY_TEXT = { error: 'text-error', warning: 'text-warning', neutral: 'text-on-surface-muted' } as const;

/** One incident in the left-hand list. Resolved incidents are shown in green. */
function IncidentListItem({ incident, active }: { incident: Incident; active: boolean }) {
  const tone = incident.status === 'resolved' ? 'text-success' : SEVERITY_TEXT[SEVERITY_TONE[incident.severity] as keyof typeof SEVERITY_TEXT] ?? 'text-warning';
  return (
    <Link
      to={`/incidents/${encodeURIComponent(incident.id)}/overview`}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'block rounded-2xl border bg-surface-bright/90 px-4 py-3.5 transition-colors',
        active ? 'border-error/70 shadow-[0_0_24px_-10px_rgb(248_113_113/0.6)]' : 'border-outline-variant hover:border-outline',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn('font-mono text-xs', tone)}>
          {incident.id} • {incident.severity}
        </span>
        <span className="text-xs text-on-surface-muted">{incident.startedAgo}</span>
      </div>
      <p className="mt-1.5 text-sm font-semibold text-white">{incident.title}</p>
      <p className="mt-1 font-mono text-xs text-on-surface-muted">
        {incident.environment} • {INCIDENT_STATUS_LABEL[incident.status]}
      </p>
    </Link>
  );
}

/**
 * Step 9: incident list (left) + the selected incident's detail tabs (right).
 * Route: /incidents/:incidentId/<tab>. Without an ID, the first incident opens.
 * DEMO DATA: the backend has no incident endpoints yet.
 */
export function IncidentsPage() {
  const { incidentId } = useParams();
  const incidents = useIncidents();
  const incident = useIncident(incidentId);
  const location = useLocation();

  if (!incidentId && incidents.data?.data[0]) {
    return <Navigate to={`/incidents/${encodeURIComponent(incidents.data.data[0].id)}/overview`} replace />;
  }
  const base = incidentId ? `/incidents/${encodeURIComponent(incidentId)}` : '';
  const onTabRoot = incidentId && location.pathname.replace(/\/$/, '') === base;

  return (
    <PageBody>
      <div className="grid gap-6 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)] xl:gap-10">
        <section aria-labelledby="inc-list" className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h1 id="inc-list" className="mr-auto whitespace-nowrap font-display text-xl font-medium text-white">
              Production Incidents
            </h1>
            {incidents.data?.source === 'demo' && <ScenarioPill>DEMO DATA • Model B</ScenarioPill>}
          </div>
          <QueryView query={incidents} loadingLabel="Loading incidents…" isEmpty={(l) => l.length === 0} empty={<EmptyState title="No incidents recorded." />}>
            {(list) => (
              <nav aria-label="Incidents" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {list.map((i) => (
                  <IncidentListItem key={i.id} incident={i} active={i.id === incidentId} />
                ))}
              </nav>
            )}
          </QueryView>
        </section>

        {incidentId && (
          <section aria-label="Incident detail" className="min-w-0 self-start overflow-hidden rounded-2xl border border-outline-variant bg-surface-bright/90 shadow-card">
            {incident.isPending && <LoadingState className="px-6" label="Loading incident…" />}
            {incident.isError && (
              <div className="p-6">
                <ErrorState error={incident.error} onRetry={() => void incident.refetch()} />
              </div>
            )}
            {incident.data && (
              <>
                {onTabRoot && <Navigate to={`${base}/overview`} replace />}
                <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5">
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-medium text-white">
                      {incident.data.data.id} • {incident.data.data.title}
                    </h2>
                    <p className="mt-1 text-xs text-on-surface-muted">
                      Environment: {incident.data.data.environment} • Service: {incident.data.data.service} • Started {incident.data.data.startedAgo} •{' '}
                      {INCIDENT_STATUS_LABEL[incident.data.data.status]}
                    </p>
                  </div>
                  <Badge tone="secondary" title="Model B causes are always shown as suspected until verified by replay">
                    Model B Root-Cause Tree
                  </Badge>
                </div>
                <div className="mt-4 border-y border-outline-variant px-4 py-1.5 sm:px-6">
                  <RouteTabs label="Incident sections" items={INCIDENT_TABS.map((t) => ({ to: `${base}/${t.to}`, label: t.label }))} />
                </div>
                <div className="p-6">
                  <Outlet context={{ incident: incident.data.data }} />
                </div>
              </>
            )}
          </section>
        )}
      </div>
      <WorkflowNav previous={{ to: '/monitoring', label: 'Production Monitoring' }} next={{ to: '/knowledge', label: 'Knowledge Base' }} />
    </PageBody>
  );
}
