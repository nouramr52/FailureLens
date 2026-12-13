import type { RiskPrediction } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { humanize, riskLabelTone } from '@/domain/labels';
import { formatScore } from '@/utils/format';

/**
 * Model A risk label as a pill. Missing prediction => "Score Unknown" (never "Low"/0).
 * The label text is the backend's predicted_label; nothing is derived from the score.
 */
export function RiskBadge({ prediction }: { prediction: RiskPrediction | undefined }) {
  if (!prediction) return <Badge tone="neutral" title="No Model A prediction recorded for this snapshot">Score Unknown</Badge>;
  return <Badge tone={riskLabelTone(prediction.predicted_label)}>{humanize(prediction.predicted_label)}</Badge>;
}

/** "0.78 (High Risk)" or "Unknown" — used in tables. */
export function RiskValue({ prediction }: { prediction: RiskPrediction | undefined }) {
  if (!prediction) return <span className="text-on-surface-muted">Unknown</span>;
  return (
    <span className="font-mono text-[12.5px]">
      {formatScore(prediction.score)} ({humanize(prediction.predicted_label).replace(/ Risk$/, '')})
    </span>
  );
}
