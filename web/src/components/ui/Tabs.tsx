import { NavLink } from 'react-router-dom';
import { cn } from '@/utils/cn';

export interface TabItem {
  /** Route path relative to the current page, e.g. "overview". */
  to: string;
  label: string;
}

/**
 * Route-driven tabs: each tab is a URL, so tabs are deep-linkable and the browser
 * back button works (analysis and incident tabs both use this).
 */
export function RouteTabs({ items, label, className }: { items: TabItem[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={cn('flex gap-1 overflow-x-auto py-1 [scrollbar-width:none]', className)}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              'whitespace-nowrap rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors',
              isActive
                ? 'bg-primary-container text-white shadow-glow'
                : 'text-on-surface-muted hover:bg-white/5 hover:text-on-surface',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
