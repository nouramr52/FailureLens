import { Card, CardHeader } from '@/components/ui/Card';
import { QueryView, UnknownValue } from '@/components/feedback/StateViews';
import { useAnalysisContext } from '@/features/analysis/analysisContext';
import { useRiskPredictions } from '@/hooks/queries';
import { ModelAPredictionCard } from './ModelAPredictionCard';

/**
 * Step 5: Model A commit-defect prediction for this analysis' snapshot.
 * The score, threshold and label come from the backend (Person 5's predict_risk via
 * POST /risk_predictions). The browser never computes or adjusts them.
 */
export function RiskTab() {
  const { analysis } = useAnalysisContext();
  const predictions = useRiskPredictions({ snapshot_id: analysis.snapshot_id });

  return (
    <div className="space-y-6">
      <QueryView query={predictions} loadingLabel="Loading Model A prediction…">
        {(list, source) => (
          <ModelAPredictionCard
            prediction={list[list.length - 1]}
            source={source}
            snapshotId={analysis.snapshot_id}
            footer={list.length > 1 && <p className="text-on-surface-muted">{list.length} predictions exist for this snapshot; showing the latest.</p>}
          />
        )}
      </QueryView>

      <Card>
        <CardHeader title="Production Failure Risk" subtitle="Release-failure prediction across services" />
        <UnknownValue reason="no production-failure model is available; only the Model A commit-defect baseline exists" />
      </Card>
    </div>
  );
}
