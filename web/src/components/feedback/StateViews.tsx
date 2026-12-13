/**
 * The five page-level data states from the architecture doc (section 3.4):
 * loading, ready, unknown, empty, error. Every data block uses these, so no screen
 * shows a blank that could be read as "nothing changed" or "zero risk".
 */
import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError, describeError } from '@/api/errors';
import type { Sourced } from '@/api/types';
import { Button, Spinner } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/utils/cn';

export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center gap-2 py-6 text-sm text-on-surface-muted', className)}>
      <Spinner className="h-4 w-4 text-primary-container" />
      {label}
    </div>
  );
}

export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-surface">
      <LoadingState label={label} />
    </div>
  );
}

export function EmptyState({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border border-dashed border-outline-variant bg-surface-low px-4 py-6 text-center', className)}>
      <p className="text-sm font-semibold text-on-surface">{title}</p>
      {children && <div className="mt-1 text-xs text-on-surface-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const code = error instanceof ApiError ? error.code ?? (error.status ? `HTTP ${error.status}` : undefined) : undefined;
  return (
    <div role="alert" className={cn('rounded-lg border border-error/30 bg-error-container/60 px-4 py-3 text-sm', className)}>
      <div className="flex items-start gap-2 text-error">
        <Icon name="warning" size={18} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Could not load this section</p>
          <p className="mt-0.5 text-[13px] text-on-surface">{describeError(error)}</p>
          {code && <p className="mt-1 font-mono text-[11px] text-on-surface-muted">{code}</p>}
        </div>
        {onRetry && (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            <Icon name="refresh" size={14} /> Retry
          </Button>
        )}
      </div>
    </div>
  );
}

/** Renders a missing value as "Unknown" with a reason instead of a blank or a zero. */
export function UnknownValue({ reason, className }: { reason: string; className?: string }) {
  return (
    <span className={cn('italic text-on-surface-muted', className)} title={reason}>
      Unknown <span className="not-italic text-[11px]">({reason})</span>
    </span>
  );
}

/** Label shown next to every section whose data is example data. */
export function DemoDataBadge({ className, text = 'DEMO DATA' }: { className?: string; text?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full bg-secondary-container px-2 py-0.5 text-[10px] font-bold tracking-wider text-secondary',
        className,
      )}
      title="Illustrative example data from src/demo/demoData.ts — not a backend record."
    >
      {text}
    </span>
  );
}

export function SourceBadge({ source }: { source: 'live' | 'demo' | undefined }) {
  if (source === 'demo') return <DemoDataBadge />;
  if (source === 'live')
    return (
      <span className="inline-flex items-center rounded-full bg-success-container px-2 py-0.5 text-[10px] font-bold tracking-wider text-success">
        LIVE
      </span>
    );
  return null;
}

interface QueryViewProps<T> {
  query: UseQueryResult<Sourced<T>>;
  loadingLabel?: string;
  /** Return true when the data should be treated as empty. */
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T, source: 'live' | 'demo') => ReactNode;
}

/** Standard loading → error → empty → ready switch for one TanStack query. */
export function QueryView<T>({ query, loadingLabel, isEmpty, empty, children }: QueryViewProps<T>) {
  if (query.isPending) return <LoadingState label={loadingLabel} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const { data, source } = query.data;
  if (isEmpty?.(data)) return <>{empty ?? <EmptyState title="Nothing to show yet." />}</>;
  return <>{children(data, source)}</>;
}

/**
 * Shown after a form passed client-side validation but the backend feature behind it
 * does not exist yet (signup, password reset, login on today's backend). It states
 * plainly that nothing was created or signed in.
 */
export function FrontendOnlyNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="rounded-xl border border-accent/40 bg-accent-soft/60 px-4 py-3 text-[13px]">
      <p className="flex items-center gap-2 font-semibold text-accent">
        <Icon name="check" size={15} /> {title}
        <span className="rounded-full border border-accent/40 px-2 py-0.5 text-[10px] font-bold tracking-wider">FRONTEND ONLY</span>
      </p>
      <div className="mt-1 text-on-surface">{children}</div>
    </div>
  );
}
