import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';

interface Step {
  to: string;
  label: string;
}

/**
 * "Previous / Next step" links at the bottom of each workflow screen, so the screens
 * read as one connected flow (analysis tabs → monitoring → incidents → knowledge base).
 */
export function WorkflowNav({ previous, next }: { previous?: Step; next?: Step }) {
  return (
    <nav aria-label="Workflow" className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
      {previous ? (
        <Link to={previous.to} className="inline-flex items-center gap-1 text-[13px] font-semibold text-on-surface-muted hover:text-primary">
          <Icon name="arrowRight" size={14} className="rotate-180" /> {previous.label}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={next.to} className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
          Next: {next.label} <Icon name="arrowRight" size={14} />
        </Link>
      )}
    </nav>
  );
}
