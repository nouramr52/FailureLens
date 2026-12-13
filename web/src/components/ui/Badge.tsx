import type { ReactNode } from 'react';
import type { Tone } from '@/domain/types';
import { cn } from '@/utils/cn';

const TONES: Record<Tone, string> = {
  neutral: 'bg-surface-container text-on-surface-muted',
  info: 'bg-primary-soft text-primary',
  success: 'bg-success-container text-success',
  warning: 'bg-warning-container text-warning',
  error: 'bg-error-container text-error',
  secondary: 'bg-secondary-container text-secondary',
};

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  mono?: boolean;
  title?: string;
}

/** Rounded status pill used for risk levels, outcomes, severities and data-source labels. */
export function Badge({ tone = 'neutral', children, className, mono, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5',
        mono && 'font-mono font-medium',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Small mono chip for IDs such as ANL-4092 or commit hashes. */
export function IdChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex rounded-md border border-primary/25 bg-primary-soft px-2 py-0.5 font-mono text-[11px] text-primary', className)}>
      {children}
    </span>
  );
}
