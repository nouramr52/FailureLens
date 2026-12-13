import { useOutletContext } from 'react-router-dom';
import type { Analysis } from '@/api/types';

/** Data the AnalysisLayout passes to every analysis tab through <Outlet context>. */
export interface AnalysisOutletContext {
  analysis: Analysis;
  source: 'live' | 'demo';
}

export const useAnalysisContext = () => useOutletContext<AnalysisOutletContext>();

/** Tab order = workflow order (code → dependencies → hypotheses → risk → staging → release). */
export const ANALYSIS_TABS = [
  { to: 'overview', label: 'Overview' },
  { to: 'changes', label: 'Code Changes' },
  { to: 'dependencies', label: 'Dependencies' },
  { to: 'hypotheses', label: 'Hypotheses' },
  { to: 'risk', label: 'Risk (Model A)' },
  { to: 'validation', label: 'Staging Validation' },
  { to: 'release', label: 'Release Decision' },
] as const;
