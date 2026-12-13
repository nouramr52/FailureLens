import { PageBody, ScenarioPill } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { ErrorState, LoadingState, QueryView } from '@/components/feedback/StateViews';
import {
  ActivityStream,
  EvidenceLinks,
  LatestAnalysisHero,
  ProjectCards,
  RecentAnalysesTable,
  ReliabilityConstellation,
  RiskSignals,
} from '@/features/dashboard/DashboardSections';
import { useAnalyses, useExperimentRuns, useIncidents, useProjects, useRecentActivity, useRiskPredictions, useStagingQueue } from '@/hooks/queries';
import { latestPrediction } from '@/domain/analysisView';
import { isDemoMode } from '@/api/services/source';
import type { StagingQueueItem } from '@/domain/types';
import { pluralize, shortId } from '@/utils/format';

/**
 * Step 1 of the workflow: the latest analysis' blast radius, its risk/evidence
 * signals, shortcuts into the workflow, activity, projects and recent analyses.
 * Backend-backed: projects, analyses, risk predictions, experiment runs.
 * Demo-only (no endpoint yet): incidents, activity stream.
 */
export function DashboardPage() {
  const demoMode = isDemoMode();
  const projects = useProjects();
  const analyses = useAnalyses();
  const predictions = useRiskPredictions({});
  const runs = useExperimentRuns({}, !demoMode);
  const stagingQueue = useStagingQueue();
  const incidents = useIncidents();
  const activity = useRecentActivity();

  const analysisList = analyses.data?.data ?? [];
  const predictionList = predictions.data?.data ?? [];
  const latest = analysisList[0];
  const latestPred = latest ? latestPrediction(predictionList, latest.snapshot_id) : undefined;
  const dataSource = analyses.data?.source;

  // Live mode: experiment runs come from the backend; demo mode: the labelled demo queue.
  const experimentItems: StagingQueueItem[] | undefined = demoMode
    ? stagingQueue.data?.data
    : runs.data?.data
        .filter((run) => !latest || latest.hypotheses.some((h) => h.id === run.hypothesis_id))
        .map((run) => ({ id: run.id, progress: 'recorded', outcome: run.outcome, description: `Hypothesis ${shortId(run.hypothesis_id)}` }));
  const experimentsQuery = demoMode ? stagingQueue : runs;
  const latestRun = experimentItems?.find((r) => r.outcome && r.outcome !== 'not_run') ?? experimentItems?.[0];
  const openIncident = incidents.data?.data.find((i) => i.status !== 'resolved');

  return (
    <PageBody>
      <h1 className="sr-only">Engineering Reliability Dashboard</h1>

      {analyses.isPending && <LoadingState label="Loading latest analysis…" />}
      {analyses.isError && <ErrorState error={analyses.error} onRetry={() => void analyses.refetch()} />}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] xl:gap-8">
        {/* Left: constellation + latest analysis */}
        <div className="min-w-0 space-y-6">
          <Card className="relative overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">Reliability Constellation</p>
                <h2 className="mt-1 font-display text-xl font-medium text-white sm:text-2xl">Project Health &amp; Blast-Radius Topology</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {dataSource && <ScenarioPill tone={dataSource}>{dataSource === 'demo' ? 'DEMO DATA' : 'LIVE • FastAPI backend'}</ScenarioPill>}
                {latest && (
                  <span className="rounded-full border border-outline-variant bg-surface-low px-3 py-1 font-mono text-xs text-on-surface" title="Model A score as recorded by the backend">
                    Model A: {latestPred ? latestPred.score.toFixed(2) : 'Unknown'}
                  </span>
                )}
              </div>
            </div>
            {predictions.isError && <ErrorState className="mt-3" error={predictions.error} onRetry={() => void predictions.refetch()} />}
            {latest ? (
              <ReliabilityConstellation analysis={latest} prediction={latestPred} />
            ) : (
              analyses.data && <p className="py-10 text-center text-sm text-on-surface-muted">No analyses recorded yet — the topology appears once an analysis exists.</p>
            )}
          </Card>

          {latest && <LatestAnalysisHero analysis={latest} latestRun={latestRun} />}
        </div>

        {/* Right: signals, shortcuts, activity */}
        <div className="min-w-0 space-y-6">
          <RiskSignals prediction={latestPred} latestRun={latestRun} />
          {experimentsQuery.isError && <ErrorState error={experimentsQuery.error} onRetry={() => void experimentsQuery.refetch()} />}
          {incidents.isError && <ErrorState error={incidents.error} onRetry={() => void incidents.refetch()} />}
          <EvidenceLinks analysis={latest} latestRun={latestRun} openIncident={openIncident} />
          <QueryView query={activity} loadingLabel="Loading activity…">
            {(items, source) => <ActivityStream items={items} source={source} />}
          </QueryView>
        </div>
      </div>

      <section aria-labelledby="projects-heading">
        <div className="mb-3 flex items-end justify-between">
          <h2 id="projects-heading" className="font-display text-lg font-medium text-white">
            Projects
          </h2>
          {projects.data && (
            <span className="text-xs text-on-surface-muted">{pluralize(projects.data.data.length, 'active repository', 'active repositories')}</span>
          )}
        </div>
        <QueryView query={projects} loadingLabel="Loading projects…">
          {(projectList) => <ProjectCards projects={projectList} analyses={analysisList} predictions={predictionList} />}
        </QueryView>
      </section>

      <section aria-labelledby="recent-heading" className="min-w-0">
        <h2 id="recent-heading" className="mb-3 font-display text-lg font-medium text-white">
          Recent Analyses
        </h2>
        <QueryView query={analyses} loadingLabel="Loading analyses…">
          {(list) => <RecentAnalysesTable analyses={list} predictions={predictionList} />}
        </QueryView>
      </section>
    </PageBody>
  );
}
