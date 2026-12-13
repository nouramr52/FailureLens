import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Right side: data-source badges, search, primary actions. */
  actions?: ReactNode;
  /** Optional tabs row rendered under the title (analysis pages). */
  children?: ReactNode;
  /** `band` draws the darker strip used by the Analysis header; default is a plain title row. */
  variant?: 'plain' | 'band';
}

/** Page title row (title, subtitle, actions, optional tabs). Uses the same horizontal padding as PageBody. */
export function PageHeader({ title, subtitle, actions, children, variant = 'plain' }: PageHeaderProps) {
  return (
    <div
      className={cn(
        'px-4 pt-6 sm:px-6 lg:px-10 xl:px-16',
        variant === 'band' ? 'border-b border-outline-variant bg-sidebar/60 pb-3 lg:px-10' : 'pb-1',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-medium tracking-tight text-white sm:text-[26px]">{title}</h1>
          {subtitle && <div className="mt-1 text-[13px] text-on-surface-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Standard page body padding (matches PageHeader). */
export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('animate-fade-up space-y-6 px-4 py-6 sm:px-6 lg:px-10 xl:px-16', className)}>{children}</div>;
}

/**
 * Pill describing the data source, shown at the top right of pages
 * ("DEMO DATA • checkout-prod", "LIVE • FastAPI backend").
 */
export function ScenarioPill({ children, tone = 'demo' }: { children: ReactNode; tone?: 'demo' | 'live' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-[12px] font-semibold',
        tone === 'live' ? 'border-success/40 bg-success-container text-success' : 'border-accent/30 bg-accent-soft text-accent',
      )}
    >
      {children}
    </span>
  );
}
