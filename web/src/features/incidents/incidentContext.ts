import { useOutletContext } from 'react-router-dom';
import type { Incident } from '@/domain/types';

export const useIncidentContext = () => useOutletContext<{ incident: Incident }>();

export const INCIDENT_TABS = [
  { to: 'overview', label: 'Overview' },
  { to: 'diagnosis', label: 'Diagnosis (Model B)' },
  { to: 'timeline', label: 'Failure Timeline' },
  { to: 'replay', label: 'Replay' },
  { to: 'remediation', label: 'Remediation' },
] as const;
