import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox, FormAlert, TextAreaField } from '@/components/ui/FormFields';
import { DemoDataBadge, EmptyState, QueryView } from '@/components/feedback/StateViews';
import { Icon } from '@/components/ui/Icon';
import { useAnalysisContext } from '@/features/analysis/analysisContext';
import { useReleaseDecision } from '@/hooks/queries';
import { useAuth } from '@/auth/useAuth';
import { RECOMMENDATION_LABELS } from '@/domain/labels';
import type { ReleaseDecision } from '@/domain/types';

type Decision = 'approve' | 'request_changes' | 'reject';
const DECISIONS: { value: Decision; label: string }[] = [
  { value: 'approve', label: 'Approve release' },
  { value: 'request_changes', label: 'Request changes' },
  { value: 'reject', label: 'Reject release' },
];

interface RecordedApproval {
  decision: Decision;
  justification: string;
  at: string;
}

/**
 * Human approval form. There is NO backend approval endpoint yet, so submitting is a
 * clearly labelled demo interaction: nothing is saved and nothing is deployed.
 */
function ApprovalForm({ decision }: { decision: ReleaseDecision }) {
  const { user } = useAuth();
  const [choice, setChoice] = useState<Decision | ''>('');
  const [justification, setJustification] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [recorded, setRecorded] = useState<RecordedApproval | null>(null);

  if (decision.approval.status !== 'pending') {
    return (
      <p className="text-sm">
        <Badge tone={decision.approval.status === 'approved' ? 'success' : 'error'}>{decision.approval.status === 'approved' ? 'Approved' : 'Rejected'}</Badge>{' '}
        by {decision.approval.approver ?? 'Unknown'} — {decision.approval.note ?? 'no note'}
      </p>
    );
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!choice) next.choice = 'Select a decision.';
    if (justification.trim().length < 15) next.justification = 'Explain your decision (at least 15 characters).';
    if (!acknowledged) next.acknowledged = 'Confirm you understand approval does not deploy.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setRecorded({ decision: choice as Decision, justification: justification.trim(), at: new Date().toLocaleTimeString() });
  };

  if (recorded) {
    return (
      <div className="space-y-3">
        <FormAlert tone="info">
          Demo interaction only: your “{DECISIONS.find((d) => d.value === recorded.decision)?.label}” decision was NOT saved, because
          the backend has no release-approval endpoint yet. Nothing was deployed.
        </FormAlert>
        <p className="text-xs text-on-surface-muted">
          {user?.full_name ?? user?.email ?? 'You'} at {recorded.at}: “{recorded.justification}”
        </p>
        <Button variant="secondary" size="sm" onClick={() => setRecorded(null)}>
          Start over
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4" aria-label="Release approval">
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold">Decision</legend>
        <div className="flex flex-wrap gap-2">
          {DECISIONS.map((d) => (
            <label
              key={d.value}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-outline-variant px-3 py-2 text-[13px] has-[:checked]:border-primary-container has-[:checked]:bg-primary-soft"
            >
              <input type="radio" name="decision" value={d.value} checked={choice === d.value} onChange={() => setChoice(d.value)} className="accent-primary" />
              {d.label}
            </label>
          ))}
        </div>
        {errors.choice && <p role="alert" className="mt-1 text-xs font-medium text-error">{errors.choice}</p>}
      </fieldset>
      <TextAreaField
        label="Justification"
        value={justification}
        onChange={(e) => setJustification(e.target.value)}
        error={errors.justification}
        hint="Reference the evidence you relied on (e.g. EXP-214, KB-104)."
      />
      <div>
        <Checkbox
          label="I understand that approval records a decision only; it does not deploy anything."
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
        {errors.acknowledged && <p role="alert" className="mt-1 text-xs font-medium text-error">{errors.acknowledged}</p>}
      </div>
      <Button type="submit">Record decision (demo)</Button>
    </form>
  );
}

/**
 * Step 7: release recommendation with supporting evidence, then a separate human
 * approval block and deployment status. The recommendation is NOT derived from Model A
 * in the browser; it comes from the (future) backend release service — demo data today.
 */
export function ReleaseTab() {
  const { analysis } = useAnalysisContext();
  const release = useReleaseDecision(analysis.id);
  const base = `/analysis/${encodeURIComponent(analysis.id)}`;

  return (
    <QueryView query={release} loadingLabel="Loading release decision…">
      {(decision) =>
        !decision ? (
          <EmptyState title="No release recommendation recorded for this analysis.">
            The backend has no release-decision endpoint yet, so recommendations and approvals cannot be loaded or saved.
          </EmptyState>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader
                title="Recommendation"
                actions={
                  <>
                    <DemoDataBadge />
                    <Badge tone={RECOMMENDATION_LABELS[decision.recommendation].tone} className="text-xs">
                      {RECOMMENDATION_LABELS[decision.recommendation].label}
                    </Badge>
                  </>
                }
              />
              <p className="text-sm">{decision.summary}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-on-surface-muted">
                {decision.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {decision.evidence.length > 0 && (
                <div className="mt-4 grid gap-2 md:grid-cols-3">
                  {decision.evidence.map((e) => (
                    <Link
                      key={e.label}
                      to={e.tab === 'knowledge' ? '/knowledge' : `${base}/${e.tab}`}
                      className="rounded-lg border border-outline-variant bg-surface-low px-3 py-2 hover:border-primary-container/40"
                    >
                      <p className="font-mono text-xs font-semibold text-primary">{e.label}</p>
                      <p className="text-xs text-on-surface-muted">{e.detail}</p>
                    </Link>
                  ))}
                </div>
              )}
              {decision.untested.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold">Untested items</p>
                  <ul className="mt-1 list-disc pl-5 text-xs text-on-surface-muted">
                    {decision.untested.map((u) => (
                      <li key={u}>{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title="Human Approval" subtitle="Final deployment decisions stay under human control." />
                <ApprovalForm decision={decision} />
              </Card>
              <Card>
                <CardHeader title="Deployment Status" />
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Icon name={decision.deployment.status === 'deployed' ? 'check' : 'lock'} size={16} />
                  {decision.deployment.status === 'deployed' ? 'Deployed' : decision.deployment.status === 'blocked' ? 'Blocked' : 'Not deployed'}
                </p>
                <p className="mt-1 text-xs text-on-surface-muted">{decision.deployment.detail}</p>
              </Card>
            </div>
          </div>
        )
      }
    </QueryView>
  );
}
