import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ActiveAnalysisChip, BrandMark, MobileNav, NavPill, UserControls } from './TopNav';
import { Icon } from '@/components/ui/Icon';
import { useAuth } from '@/auth/useAuth';
import { appConfig } from '@/config/env';

/**
 * Layout for every private page: sticky top bar (brand | pill navigation | active
 * analysis + sign out). Below 1024px the navigation moves into a drop-down menu.
 * Pages render inside <Outlet/>.
 */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const { authDisabled } = useAuth();

  // Close the mobile menu on navigation.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-sidebar/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link to="/dashboard" aria-label="FailureLens dashboard" className="shrink-0">
            <BrandMark />
          </Link>

          <div className="hidden lg:block">
            <NavPill />
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <ActiveAnalysisChip />
            </div>
            {appConfig.dataMode === 'demo' && (
              <span className="hidden whitespace-nowrap rounded-full border border-outline-variant bg-surface-container px-3 py-1 text-[11px] font-semibold text-on-surface-muted xl:inline">
                DEMO MODE
              </span>
            )}
            <UserControls compact />
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-outline-variant text-white lg:hidden"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
            >
              <Icon name={menuOpen ? 'x' : 'menu'} size={17} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="animate-fade-up border-t border-outline-variant bg-sidebar px-4 py-3 sm:px-6 lg:hidden">
            <MobileNav onNavigate={() => setMenuOpen(false)} />
            <div className="mt-3 md:hidden">
              <ActiveAnalysisChip onNavigate={() => setMenuOpen(false)} />
            </div>
          </div>
        )}
      </header>

      {authDisabled && (
        <div role="note" className="border-b border-error/40 bg-error-container px-4 py-1.5 text-center text-xs font-semibold text-red-100">
          Authentication is DISABLED (VITE_AUTH_MODE=disabled) — local development only. The backend has no login layer yet.
        </div>
      )}
      {appConfig.dataMode === 'demo' && (
        <div role="note" className="border-b border-secondary/30 bg-secondary-container/60 px-4 py-1.5 text-center text-xs font-semibold text-secondary">
          Demo mode (VITE_DATA_MODE=demo): every section shows illustrative DEMO DATA, not backend records.
        </div>
      )}

      <main className="mx-auto w-full max-w-[1600px]">
        <Outlet />
      </main>
    </div>
  );
}
