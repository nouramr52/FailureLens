/**
 * Colours for SVG graphs (topology, knowledge graph, dependency graph, dashboard
 * constellation). SVG attributes cannot use Tailwind classes, so the dark-theme
 * palette lives here in one place.
 */
export type GraphTone = 'success' | 'error' | 'warning' | 'info' | 'accent' | 'secondary' | 'neutral';

export const GRAPH_TONES: Record<GraphTone, { fill: string; stroke: string; text: string; sub: string }> = {
  success: { fill: '#05302a', stroke: '#10b981', text: '#e6fffa', sub: '#34d399' },
  error: { fill: '#3f130e', stroke: '#f87171', text: '#fde2e2', sub: '#f87171' },
  warning: { fill: '#3a2005', stroke: '#f59e0b', text: '#fde68a', sub: '#fbbf24' },
  info: { fill: '#0c1a33', stroke: '#60a5fa', text: '#93c5fd', sub: '#93c5fd' },
  accent: { fill: '#0a1730', stroke: '#22d3ee', text: '#67e8f9', sub: '#67e8f9' },
  secondary: { fill: '#3b1f7a', stroke: '#a78bfa', text: '#f3e8ff', sub: '#ddd6fe' },
  neutral: { fill: '#111a2e', stroke: '#475569', text: '#cbd5e1', sub: '#94a3b8' },
};

/** Muted line colour for edges that carry no status. */
export const GRAPH_EDGE_NEUTRAL = '#64748b';
export const GRAPH_GRID = '#1e2a44';
