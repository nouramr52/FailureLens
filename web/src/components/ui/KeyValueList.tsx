import type { JsonObject } from '@/api/types';
import { humanize } from '@/domain/labels';
import { formatValue } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { ReactNode } from 'react';

/**
 * Renders a backend JSON object (conditions, observations, config...) as a definition
 * list. Values are plain text — never HTML — because they are data, not markup.
 */
export function KeyValueList({ data, className, emptyText = 'Not recorded' }: { data: JsonObject | null | undefined; className?: string; emptyText?: string }) {
  const entries = Object.entries(data ?? {});
  if (entries.length === 0) return <p className="text-xs italic text-on-surface-muted">{emptyText}</p>;
  return (
    <dl className={cn('grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-1.5 text-[13px]', className)}>
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="min-w-0 text-on-surface-muted">{humanize(key)}</dt>
          <dd className="min-w-0 font-mono text-[12px] text-on-surface [overflow-wrap:anywhere]">{formatValue(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Mono inline code, as used for service names and file paths in the designs. */
export function Code({ children, className }: { children: ReactNode; className?: string }) {
  return <code className={cn('font-mono text-[12.5px] text-primary [overflow-wrap:anywhere]', className)}>{children}</code>;
}
