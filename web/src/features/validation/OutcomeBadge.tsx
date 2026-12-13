import { Badge } from '@/components/ui/Badge';
import { outcomeInfo } from '@/domain/labels';

/** Experiment outcome pill, using the shared outcome wording (observed / not observed / inconclusive / not run). */
export function OutcomeBadge({ outcome }: { outcome: string | null | undefined }) {
  const info = outcomeInfo(outcome);
  return (
    <Badge tone={info.tone} title={info.description}>
      {info.label}
    </Badge>
  );
}
