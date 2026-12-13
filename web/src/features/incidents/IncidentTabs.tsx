/**
 * Incident detail tabs (step 9: incident investigation). Model B root-cause output
 * is always shown as "suspected" with its evidence; the UI never promotes it to a
 * confirmed cause and never computes a confidence.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { FormAlert } from '@/components/ui/FormFields';
import { Icon } from '@/components/ui/Icon';
import { UnknownValue } from '@/components/feedback/StateViews';
import { useIncidentContext } from './incidentContext';
import type { RemediationAction, SuspectedCause, TimelineEvent, Tone } from '@/domain/types';
import { cn } from '@/utils/cn';

export function IncidentOverviewTab() {
  const { incident } = useIncidentContext();
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-on-surface">
        {/* Highlight the affected service name inside the summary, as in the design. */}
        {incident.summary.split(incident.service).flatMap((part, i) =>
          i === 0 ? [part] : [<code key={i} className="font-mono text-accent">{incident.service}</code>, part],
        )}
      </p>
      {incident.candidateChange ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-low px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-white">
              Candidate Change: {incident.candidateChange.analysisId} (Commit {incident.candidateChange.commit})
            </p>
            <p className="text-xs text-on-surface-muted">{incident.candidateChange.description}</p>
          </div>
          <Link
            to={`/analysis/${encodeURIComponent(incident.candidateChange.analysisId)}/overview`}
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"
          >
            Open Analysis <Icon name="arrowRight" size={13} />
          </Link>
        </div>
      ) : (
        <p className="text-xs italic text-on-surface-muted">No candidate change correlated with this incident.</p>
      )}
    </div>
  );
}

const VERIFICATION_TONE: Record<SuspectedCause['verification'], Tone> = { verified: 'success', suspected: 'secondary', rejected: 'neutral' };

export function IncidentDiagnosisTab() {
  const { incident } = useIncidentContext();
  return (
    <div className="space-y-3">
      <p className="text-xs text-on-surface-muted">Ranked AI-assisted diagnostic hypotheses (Model B). Treat as suspected until verified by replay.</p>
      {incident.suspectedCauses.map((cause) => (
        <div key={cause.rank} className="rounded-lg border border-outline-variant px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-sm font-semibold">
              #{cause.rank} {cause.title}
            </p>
            <div className="flex items-center gap-2">
              <Badge tone={VERIFICATION_TONE[cause.verification]}>{cause.verification === 'suspected' ? 'Suspected' : cause.verification === 'verified' ? 'Verified' : 'Rejected'}</Badge>
              <span className="font-mono text-xs">
                {cause.confidence === null ? <UnknownValue reason="no confidence supplied" /> : `confidence ${cause.confidence.toFixed(2)}`}
              </span>
            </div>
          </div>
          <ul className="mt-2 list-disc pl-5 text-xs text-on-surface-muted">
            {cause.evidence.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          {cause.linkedAnalysisId && (
            <Link to={`/analysis/${encodeURIComponent(cause.linkedAnalysisId)}/validation`} className="mt-2 inline-block text-xs font-semibold text-primary hover:underline">
              View staging evidence for {cause.linkedAnalysisId}
            </Link>
          )}
        </div>
      ))}
    </div>
  );
}

const KIND_COLOR: Record<TimelineEvent['kind'], string> = {
  deploy: 'bg-primary-container',
  alert: 'bg-error',
  metric: 'bg-warning',
  action: 'bg-success',
  change: 'bg-secondary',
};

export function IncidentTimelineTab() {
  const { incident } = useIncidentContext();
  return (
    <ol className="relative space-y-4 border-l-2 border-outline-variant pl-6">
      {incident.timeline.map((event, i) => (
        <li key={i} className="relative">
          <span className={cn('absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-surface-bright', KIND_COLOR[event.kind])} aria-hidden="true" />
          <p className="font-mono text-xs text-on-surface-muted">
            {event.time} • {event.lane}
          </p>
          <p className="text-sm font-semibold">{event.title}</p>
          {event.detail && <p className="text-xs text-on-surface-muted">{event.detail}</p>}
        </li>
      ))}
    </ol>
  );
}

export function IncidentReplayTab() {
  const { incident } = useIncidentContext();
  const [confirming, setConfirming] = useState(false);
  const [requested, setRequested] = useState(false);
  const { replay } = incident;
  return (
    <div className="space-y-3">
      <p className="text-[13px]">
        Replay re-runs the suspected root cause in staging to verify it.{' '}
        {replay.experimentTemplate && (
          <>
            Template: <span className="font-mono">{replay.experimentTemplate}</span>.
          </>
        )}
      </p>
      <p className="text-xs text-on-surface-muted">{replay.reason}</p>
      {requested ? (
        <FormAlert tone="info">Demo interaction only: no replay was started — the backend has no replay/experiment job endpoint yet.</FormAlert>
      ) : (
        <Button onClick={() => setConfirming(true)} disabled={!replay.feasible} title={replay.feasible ? undefined : replay.reason}>
          <Icon name="play" size={14} /> Request staging replay
        </Button>
      )}
      <ConfirmDialog
        open={confirming}
        title="Request staging replay?"
        confirmLabel="Request replay (demo)"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          setRequested(true);
        }}
      >
        This would inject the suspected fault into checkout-staging-eu1. In this build it is a demo interaction and nothing will run.
      </ConfirmDialog>
    </div>
  );
}

const ACTION_TONE: Record<RemediationAction['status'], Tone> = { proposed: 'info', in_progress: 'warning', done: 'success' };

export function IncidentRemediationTab() {
  const { incident } = useIncidentContext();
  return (
    <ul className="space-y-2">
      {incident.remediation.map((action) => (
        <li key={action.title} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-outline-variant px-4 py-3">
          <div>
            <p className="text-sm font-semibold">{action.title}</p>
            <p className="text-xs text-on-surface-muted">
              {action.detail}
              {action.source && (
                <>
                  {' '}
                  •{' '}
                  <Link to={`/knowledge?q=${encodeURIComponent(action.source)}`} className="font-semibold text-primary hover:underline">
                    {action.source}
                  </Link>
                </>
              )}
            </p>
          </div>
          <Badge tone={ACTION_TONE[action.status]}>{action.status === 'in_progress' ? 'In progress' : action.status === 'done' ? 'Done' : 'Proposed'}</Badge>
        </li>
      ))}
    </ul>
  );
}
