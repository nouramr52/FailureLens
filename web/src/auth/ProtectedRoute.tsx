import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { FullPageLoader } from '@/components/feedback/StateViews';

/**
 * Guards every private route. Unauthenticated users go to /login with the page they
 * asked for in ?next=, so they return to it after signing in.
 */
export function ProtectedRoute() {
  const { status, sessionExpired } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <FullPageLoader label="Checking your session…" />;

  if (status === 'anonymous') {
    const params = new URLSearchParams({ next: `${location.pathname}${location.search}` });
    if (sessionExpired) params.set('reason', 'expired');
    return <Navigate to={`/login?${params.toString()}`} replace />;
  }

  return <Outlet />;
}
