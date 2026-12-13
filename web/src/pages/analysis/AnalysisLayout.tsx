import { useEffect } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { PageBody, PageHeader, ScenarioPill } from '@/components/layout/PageHeader';
import { RouteTabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { ErrorState, LoadingState } from '@/components/feedback/StateViews';
import { ButtonLink } from '@/components/ui/Button';
import { useAnalysis } from '@/hooks/queries';
import { useActiveAnalysis } from '@/hooks/useActiveAnalysis';
import { ANALYSIS_TABS, type AnalysisOutletContext } from '@/features/analysis/analysisContext';
import { WorkflowNav } from '@/features/analysis/WorkflowNav';
import { analysisDisplayId, commitLabel } from '@/domain/analysisView';
import { getAnalysisMeta } from '@/api/services/demoOnlyServices';
import { shortId } from '@/utils/format';

/**
 * Steps 2–7 of the workflow live under one analysis so its header (ID, project,
 * commit, snapshot) stays visible while switching tabs (architecture doc 4.1).
 * Route: /analysis/:analysisId/<tab>
 */
export function AnalysisLayout() {
  const { analysisId = '' } = useParams();
  const query = useAnalysis(analysisId);
  const { setActiveAnalysisId } = useActiveAnalysis();
  const location = useLocation();

  // Opening an analysis makes it the active one (kept across screens).
  useEffect(() => {
    if (query.data) setActiveAnalysisId(query.data.data.id);
  }, [query.data, setActiveAnalysisId]);

  if (query.isPending) {
    return (
      <PageBody>
        <LoadingState label="Loading analysis…" />
      </PageBody>
    );
  }
  if (query.isError) {
    return (
      <PageBody>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        <ButtonLink to="/analyses" variant="secondary">
          Browse all analyses
        </ButtonLink>
      </PageBody>
    );
  }

  const { data: analysis, source } = query.data;
  const meta = getAnalysisMeta(analysis.id);
  const base = `/analysis/${encodeURIComponent(analysis.id)}`;
  const currentTab = location.pathname.split('/').pop();
  const index = ANALYSIS_TABS.findIndex((t) => t.to === currentTab);
  const previous = index > 0 ? ANALYSIS_TABS[index - 1] : undefined;
  const next = index >= 0 && index < ANALYSIS_TABS.length - 1 ? ANALYSIS_TABS[index + 1] : undefined;
  const context: AnalysisOutletContext = { analysis, source };

  return (
    <>
      <PageHeader
        variant="band"
        title={
          <span className="flex flex-wrap items-center gap-2">
            Analysis {analysisDisplayId(analysis)}
            {meta ? (
              <Badge tone="warning" className="border border-warning/40">
                Completed • {meta.releaseStatus}
              </Badge>
            ) : (
              <Badge tone="neutral" title="The backend stores analysis records but no workflow status yet">
                Recorded
              </Badge>
            )}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Project: <code className="font-mono text-accent">{meta?.projectLabel ?? shortId(analysis.project_id)}</code>
            </span>
            <span>
              Commit: <code className="font-mono text-on-surface">{commitLabel(analysis)}</code>
            </span>
            <span>
              Snapshot: <code className="font-mono text-on-surface">{shortId(analysis.snapshot_id, 20)}</code>
            </span>
          </span>
        }
        actions={
          <>
            <ScenarioPill tone={source}>{source === 'demo' ? 'DEMO DATA • Illustrative analysis' : 'LIVE • FastAPI backend'}</ScenarioPill>
            <ButtonLink to="/analyses" variant="secondary" size="sm">
              All analyses
            </ButtonLink>
          </>
        }
      >
        <RouteTabs label="Analysis sections" items={ANALYSIS_TABS.map((t) => ({ to: `${base}/${t.to}`, label: t.label }))} />
      </PageHeader>
      <PageBody>
        <Outlet context={context} />
        <WorkflowNav
          previous={previous && { to: `${base}/${previous.to}`, label: previous.label }}
          next={next ? { to: `${base}/${next.to}`, label: next.label } : { to: '/monitoring', label: 'Production Monitoring' }}
        />
      </PageBody>
    </>
  );
}
