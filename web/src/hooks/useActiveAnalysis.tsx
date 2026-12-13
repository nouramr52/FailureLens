/**
 * Remembers which analysis the user is working on, so moving between Dashboard,
 * Analysis, Monitoring and Incidents keeps that selection (team task: "Keep that
 * selection when moving between screens"). Stored in sessionStorage: it survives a
 * reload but not a new browser session, and holds only an opaque ID.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

const KEY = 'failurelens.activeAnalysisId';

interface ActiveAnalysisValue {
  activeAnalysisId: string | null;
  setActiveAnalysisId: (id: string | null) => void;
}

const ActiveAnalysisContext = createContext<ActiveAnalysisValue | null>(null);

function readStored(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function ActiveAnalysisProvider({ children }: { children: ReactNode }) {
  const [activeAnalysisId, setState] = useState<string | null>(readStored);

  const setActiveAnalysisId = useCallback((id: string | null) => {
    setState(id);
    try {
      if (id) sessionStorage.setItem(KEY, id);
      else sessionStorage.removeItem(KEY);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const value = useMemo(() => ({ activeAnalysisId, setActiveAnalysisId }), [activeAnalysisId, setActiveAnalysisId]);
  return <ActiveAnalysisContext.Provider value={value}>{children}</ActiveAnalysisContext.Provider>;
}

export function useActiveAnalysis(): ActiveAnalysisValue {
  const ctx = useContext(ActiveAnalysisContext);
  if (!ctx) throw new Error('useActiveAnalysis must be used inside <ActiveAnalysisProvider>.');
  return ctx;
}
