/**
 * All user-visible wording for backend status values lives here, so every screen
 * uses the same words (architecture doc, boundary rule 1).
 */
import type { ExperimentOutcome } from '@/api/types';
import type { IncidentStatus, ReleaseRecommendation, Severity, Tone } from './types';

export const OUTCOME_LABELS: Record<ExperimentOutcome, { label: string; tone: Tone; description: string }> = {
  observed: {
    label: 'Observed',
    tone: 'error',
    description: 'Usable experiment, fault verified, expected failure met the agreed criterion.',
  },
  not_observed: {
    label: 'Not observed',
    tone: 'success',
    description: 'Usable experiment, fault verified, expected failure did not occur under tested conditions.',
  },
  inconclusive: {
    label: 'Inconclusive',
    tone: 'warning',
    description: 'Execution occurred, but baseline, activation or observations do not support a reliable conclusion.',
  },
  not_run: {
    label: 'Not run',
    tone: 'neutral',
    description: 'No experiment executed.',
  },
};

export function outcomeInfo(outcome: string | null | undefined) {
  if (outcome && outcome in OUTCOME_LABELS) return OUTCOME_LABELS[outcome as ExperimentOutcome];
  return { label: 'Unknown', tone: 'neutral' as Tone, description: 'Outcome was not recorded.' };
}

/**
 * Tone for Model A's predicted_label. We only colour the label the backend sent;
 * we never derive a label from the score.
 */
export function riskLabelTone(label: string | null | undefined): Tone {
  const value = (label ?? '').toLowerCase();
  if (value.includes('high')) return 'error';
  if (value.includes('medium') || value.includes('moderate')) return 'warning';
  if (value.includes('low')) return 'success';
  return 'neutral';
}

export function humanize(value: string): string {
  return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const RECOMMENDATION_LABELS: Record<ReleaseRecommendation, { label: string; tone: Tone }> = {
  deploy: { label: 'Deploy', tone: 'success' },
  caution: { label: 'Caution', tone: 'warning' },
  review: { label: 'Review', tone: 'info' },
  block: { label: 'Block', tone: 'error' },
};

export const SEVERITY_TONE: Record<Severity, Tone> = {
  'SEV-1': 'error',
  'SEV-2': 'error',
  'SEV-3': 'warning',
  'SEV-4': 'neutral',
};

export const INCIDENT_STATUS_LABEL: Record<IncidentStatus, string> = {
  investigating: 'Investigating',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
};

/**
 * True only when the backend recorded the hypothesis as AI output (e.g. "ai", "ai_suspected").
 * Matches "ai" as a whole word or prefix, so "manual" or "maintainer" are never treated as AI.
 */
export function isAiSource(source: string): boolean {
  return /(^|[^a-z])ai([^a-z]|$)/i.test(source);
}

/** Mandatory Model A limitation text (Person 5 hand-over). Display wherever a score is shown. */
export const MODEL_A_LIMITATION =
  'Commit-defect baseline trained/evaluated on ApacheJIT; not validated on demo-shop.';
