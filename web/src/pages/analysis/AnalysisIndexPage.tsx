import { Navigate, useNavigate } from 'react-router-dom';
import { PageBody, PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, QueryView, SourceBadge } from '@/components/feedback/StateViews';
import { useAnalyses } from '@/hooks/queries';
import { useActiveAnalysis } from '@/hooks/useActiveAnalysis';
import { analysisDisplayId, analysisTitle, commitLabel, normalizeChangedFiles } from '@/domain/analysisView';
import { formatDateTime, pluralize } from '@/utils/format';

/** /analysis — reopens the active analysis, if any. */
export function AnalysisRedirect() {
  const { activeAnalysisId } = useActiveAnalysis();
  if (activeAnalysisId) return <Navigate to={`/analysis/${encodeURIComponent(activeAnalysisId)}/overview`} replace />;
  return <Navigate to="/analyses" replace />;
}

/** /analyses — every stored analysis, newest first. Load a saved analysis by clicking its row. */
export function AnalysisListPage() {
  const analyses = useAnalyses();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Analyses"
        subtitle="Saved change analyses (GET /api/v1/analyses). Select one to inspect its workflow."
        actions={<SourceBadge source={analyses.data?.source} />}
      />
      <PageBody>
        <QueryView
          query={analyses}
          loadingLabel="Loading analyses…"
          isEmpty={(list) => list.length === 0}
          empty={<EmptyState title="No analyses recorded yet.">Analyses are created by Person 3's analysis command via POST /api/v1/analyses.</EmptyState>}
        >
          {(list) => (
            <DataTable
              caption="All analyses"
              rows={list}
              rowKey={(a) => a.id}
              onRowClick={(a) => navigate(`/analysis/${encodeURIComponent(a.id)}/overview`)}
              columns={[
                { key: 'id', header: 'ID', render: (a) => <span className="font-mono text-xs text-primary">{analysisDisplayId(a)}</span> },
                { key: 'title', header: 'Change', render: (a) => <span className="font-semibold">{analysisTitle(a)}</span> },
                { key: 'commit', header: 'Commit', render: (a) => <code className="font-mono text-xs">{commitLabel(a)}</code> },
                { key: 'files', header: 'Files', render: (a) => pluralize(normalizeChangedFiles(a.change_set.changed_files).length, 'file') },
                { key: 'created', header: 'Created', render: (a) => formatDateTime(a.created_at) },
              ]}
            />
          )}
        </QueryView>
      </PageBody>
    </>
  );
}
