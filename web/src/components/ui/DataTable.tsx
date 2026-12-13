import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Highlights a row (e.g. the selected incident). */
  isRowActive?: (row: T) => boolean;
  caption?: string;
}

/**
 * Simple accessible table with the header style from the designs. Clickable rows are
 * also keyboard-activatable (Enter/Space).
 */
export function DataTable<T>({ columns, rows, rowKey, onRowClick, isRowActive, caption }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-xl border border-outline-variant bg-surface-bright shadow-card">
      <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="bg-surface-low">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn('px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-on-surface-muted', col.className)}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
              tabIndex={onRowClick ? 0 : undefined}
              className={cn(
                'border-t border-outline-variant',
                onRowClick && 'cursor-pointer hover:bg-surface-low',
                isRowActive?.(row) && 'bg-surface-low',
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={cn('px-4 py-3 align-middle', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
