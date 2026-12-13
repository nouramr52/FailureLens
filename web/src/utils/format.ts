/** Display helpers. They format values; they never invent missing ones. */

/** Shortens long opaque IDs (UUIDs, 40-char SHAs) for display. Demo IDs like ANL-4092 are kept. */
export function shortId(id: string | null | undefined, length = 8): string {
  if (!id) return 'Unknown';
  return id.length > 12 ? id.slice(0, length) : id;
}

export function formatScore(score: number | null | undefined): string {
  return typeof score === 'number' && Number.isFinite(score) ? score.toFixed(2) : 'Unknown';
}

/**
 * Parses a backend timestamp. PostgreSQL returns an offset ("+00:00"); SQLite (local
 * fallback) returns none. Backend times are UTC, so a missing offset is treated as UTC.
 */
export function parseServerDate(iso: string): Date {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  return new Date(hasZone ? iso : `${iso.replace(' ', 'T')}Z`);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Unknown';
  const date = parseServerDate(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** Relative time like "12m ago"; falls back to the absolute date for older values. */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'Unknown';
  const then = parseServerDate(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const minutes = Math.round((now - then) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days}d ago` : formatDateTime(iso);
}

/** Renders JSON scalar values as readable text; objects become compact JSON. */
export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Unknown';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (Array.isArray(value)) return value.length === 0 ? 'None' : value.map(formatValue).join(', ');
  if (typeof value === 'object') {
    // Nested JSON objects read as "key: value, key: value" instead of raw JSON.
    const entries = Object.entries(value as Record<string, unknown>);
    return entries.length === 0 ? 'None' : entries.map(([k, v]) => `${k}: ${formatValue(v)}`).join(', ');
  }
  return String(value);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
