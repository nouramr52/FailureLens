import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface CardProps {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}

/** White rounded container used for every content block in the designs. */
export function Card({ children, className, as: Tag = 'section' }: CardProps) {
  return (
    <Tag className={cn('rounded-2xl border border-outline-variant bg-surface-bright/90 p-5 shadow-card sm:p-6', className)}>
      {children}
    </Tag>
  );
}

interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, actions, className }: CardHeaderProps) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-start justify-between gap-2', className)}>
      <div className="min-w-0">
        <h3 className="font-display text-[17px] font-medium text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-on-surface-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Small uppercase label used above KPI values ("ANALYSIS STATUS"). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-wide text-on-surface-muted', className)}>{children}</p>;
}
