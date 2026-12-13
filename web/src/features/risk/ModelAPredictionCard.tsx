import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { RiskPrediction } from '@/api/types';
import { Card, CardHeader, Eyebrow } from '@/components/ui/Card';
import { KeyValueList } from '@/components/ui/KeyValueList';
import { Icon } from '@/components/ui/Icon';
import { SourceBadge } from '@/components/feedback/StateViews';
import { MODEL_A_LIMITATION } from '@/domain/labels';
import { formatScore } from '@/utils/format';
import { RiskBadge } from './RiskBadge';

interface ModelAPredictionCardProps {
  /** Latest prediction for the analysis' snapshot; `undefined` renders "Unavailable" (never zero risk). */
  prediction: RiskPrediction | undefined;
  source: 'live' | 'demo';
  snapshotId: string;
  /** Compact = Analysis overview card (no feature table). Full = Risk (Model A) tab. */
  compact?: boolean;
  /** Optional "see details" link shown in the compact header. */
  detailsTo?: string;
  /** Extra lines under the metrics (e.g. "3 predictions exist"). */
  footer?: ReactNode;
}

/**
 * Model A (commit-defect baseline) card: score, threshold, label, model version and the
 * mandatory limitation sentence. All four values come from the backend record produced
 * by Person 5's predict_risk(); this component only displays them.
 */
export function ModelAPredictionCard({ prediction, source, snapshotId, compact = false, detailsTo, footer }: ModelAPredictionCardProps) {
  const title = 'Model A — Commit-Defect Baseline';
  const limitation = (
    <div role="note" className="mt-5 flex gap-2 rounded-lg border border-warning/40 bg-warning-container/70 px-3 py-2 text-xs text-on-surface">
      <Icon name="info" size={15} className="mt-0.5 shrink-0 text-warning" />
      <span>{MODEL_A_LIMITATION} AI prediction only — it does not alter approval or deployment status.</span>
    </div>
  );

  if (!prediction) {
    return (
      <Card>
        <CardHeader title={title} />
        <p className="text-2xl font-semibold text-on-surface-muted">Unavailable</p>
        <p className="mt-1 text-sm text-on-surface-muted">
          No risk prediction has been recorded for snapshot <code className="font-mono">{snapshotId}</code>. This is not the same as zero
          risk.
        </p>
      </Card>
    );
  }

  const metricClass = compact ? 'text-xl' : 'text-2xl';
  return (
    <Card>
      <CardHeader
        title={title}
        subtitle={compact ? undefined : `Prediction ${prediction.id}`}
        actions={
          <>
            <SourceBadge source={source} />
            <RiskBadge prediction={prediction} />
          </>
        }
      />
      <div className={compact ? 'grid grid-cols-2 gap-4' : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4'}>
        <div>
          <Eyebrow>Score</Eyebrow>
          <p className={`mt-1 font-mono font-semibold ${metricClass}`}>{formatScore(prediction.score)}</p>
        </div>
        <div>
          <Eyebrow>Threshold</Eyebrow>
          <p className={`mt-1 font-mono font-semibold ${metricClass}`}>{formatScore(prediction.threshold)}</p>
        </div>
        <div>
          <Eyebrow>Predicted label</Eyebrow>
          <p className="mt-1 font-mono text-base font-semibold">{prediction.predicted_label}</p>
        </div>
        <div>
          <Eyebrow>Model version</Eyebrow>
          <p className="mt-1 break-all font-mono text-[13px]">{prediction.model_version}</p>
        </div>
      </div>

      {!compact && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold">Features ({prediction.feature_set})</p>
            <KeyValueList data={prediction.features} />
          </div>
          <div className="space-y-2 text-xs">
            <p>
              <span className="font-semibold">Scope:</span> <code className="font-mono">{prediction.scope}</code>
            </p>
            <p>
              <span className="font-semibold">Commit:</span> <code className="font-mono">{prediction.commit_id}</code>
            </p>
            {footer}
          </div>
        </div>
      )}

      {limitation}
      {compact && detailsTo && (
        <Link to={detailsTo} className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
          Features and scope →
        </Link>
      )}
    </Card>
  );
}
