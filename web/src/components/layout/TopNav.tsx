/**
 * Top navigation bar from the Stitch designs: brand on the left, pill-shaped main
 * navigation in the centre (lg+), active-analysis chip and sign-out on the right.
 * Below lg the pill collapses into a slide-down menu (MobileNav).
 */
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useAuth } from '@/auth/useAuth';
import { useActiveAnalysis } from '@/hooks/useActiveAnalysis';
import { getAnalysisMeta } from '@/api/services/demoOnlyServices';
import { cn } from '@/utils/cn';
import { shortId } from '@/utils/format';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

/** Main navigation, in workflow order (architecture doc section 4). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/analysis', label: 'Analysis', icon: 'analysis' },
  { to: '/monitoring', label: 'Monitoring', icon: 'monitoring' },
  { to: '/incidents', label: 'Incidents', icon: 'incidents' },
  { to: '/knowledge', label: 'Knowledge Base', icon: 'knowledge' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

/** Logo tile + product name. `subtitle` differs between the app ("AI Reliability OS") and sign-in pages. */
export function BrandMark({ subtitle = 'AI Reliability OS', large = false }: { subtitle?: string; large?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-xl bg-primary-container text-white shadow-glow',
          large ? 'h-11 w-11' : 'h-9 w-9',
        )}
      >
        <Icon name="logo" size={large ? 22 : 19} strokeWidth={2.2} />
      </span>
      <div className="leading-tight">
        <p className={cn('font-display font-medium text-white', large ? 'text-xl' : 'text-[16px]')}>FailureLens</p>
        <p className={cn('font-semibold text-accent', large ? 'text-[13px]' : 'text-[12px]')}>{subtitle}</p>
      </div>
    </div>
  );
}

/** Desktop pill navigation. */
export function NavPill() {
  return (
    <nav aria-label="Main" className="flex items-center gap-0.5 rounded-full border border-outline-variant bg-sidebar-raised/60 p-1 backdrop-blur">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors xl:px-4',
              isActive ? 'bg-primary-container text-white shadow-glow' : 'text-sidebar-text hover:bg-white/5 hover:text-white',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Vertical navigation used inside the mobile/tablet menu. */
export function MobileNav({ onNavigate }: { onNavigate: () => void }) {
  return (
    <nav aria-label="Main" className="grid gap-1 sm:grid-cols-2">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
              isActive ? 'bg-primary-container text-white' : 'text-sidebar-text hover:bg-white/5 hover:text-white',
            )
          }
        >
          <Icon name={item.icon} size={16} />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** "Active • ANL-4092" chip: the analysis the user is working on, kept across screens. */
export function ActiveAnalysisChip({ onNavigate }: { onNavigate?: () => void }) {
  const { activeAnalysisId } = useActiveAnalysis();
  if (!activeAnalysisId) return null;
  const label = getAnalysisMeta(activeAnalysisId)?.displayId ?? shortId(activeAnalysisId);
  return (
    <Link
      to={`/analysis/${encodeURIComponent(activeAnalysisId)}`}
      onClick={onNavigate}
      aria-label={`Active analysis ${label}`}
      title="The analysis you are currently working on"
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent hover:border-accent"
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
      </span>
      Active • <span className="font-mono">{label}</span>
    </Link>
  );
}

/** Current user initials + sign-out button. */
export function UserControls({ compact = false }: { compact?: boolean }) {
  const { user, authDisabled, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate(authDisabled ? '/dashboard' : '/login', { replace: true });
  };

  const displayName = user?.full_name || user?.email || (authDisabled ? 'Auth disabled' : 'Signed in');
  const initials = displayName
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

  return (
    <div className="flex items-center gap-2">
      {compact ? (
        <span
          className="hidden h-8 w-8 items-center justify-center rounded-full bg-surface-container text-[11px] font-semibold text-on-surface sm:flex"
          title={displayName}
          aria-label={`Signed in as ${displayName}`}
        >
          {initials || '?'}
        </span>
      ) : (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
          {user?.role && <p className="truncate text-xs text-sidebar-text">{user.role}</p>}
        </div>
      )}
      <button
        type="button"
        onClick={handleLogout}
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-outline-variant text-sidebar-text transition-colors hover:border-outline hover:text-white"
        aria-label="Sign out"
        title="Sign out"
      >
        <Icon name="logout" size={15} />
      </button>
    </div>
  );
}
