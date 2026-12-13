import type { Component, ComponentRelationship } from '@/api/types';
import type { ComponentRole } from '@/domain/analysisView';
import { GRAPH_EDGE_NEUTRAL, GRAPH_TONES } from '@/components/graph/graphTheme';

interface DependencyGraphProps {
  components: Component[];
  relationships: ComponentRelationship[];
  roles: Map<string, ComponentRole>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const COLUMN: Record<ComponentRole, number> = { upstream: 0, modified: 1, downstream: 2, related: 3 };
const FILL: Record<ComponentRole, { bg: string; border: string; text: string }> = {
  modified: { bg: GRAPH_TONES.error.fill, border: GRAPH_TONES.error.stroke, text: GRAPH_TONES.error.text },
  downstream: { bg: GRAPH_TONES.warning.fill, border: GRAPH_TONES.warning.stroke, text: GRAPH_TONES.warning.text },
  upstream: { bg: GRAPH_TONES.info.fill, border: GRAPH_TONES.info.stroke, text: GRAPH_TONES.info.text },
  related: { bg: GRAPH_TONES.neutral.fill, border: GRAPH_TONES.neutral.stroke, text: GRAPH_TONES.neutral.text },
};

const NODE_W = 170;
const NODE_H = 44;
const COL_GAP = 70;
const ROW_GAP = 26;

/**
 * Service-level dependency graph drawn as SVG (small graphs, < ~30 nodes).
 * Layout: upstream callers | modified | downstream dependencies | other related.
 * Arrows follow the backend edge direction (source depends on / calls target).
 * Nodes are buttons, so the graph is keyboard accessible.
 */
export function DependencyGraph({ components, relationships, roles, selectedId, onSelect }: DependencyGraphProps) {
  const columns = new Map<number, Component[]>();
  for (const c of components) {
    const col = COLUMN[roles.get(c.id) ?? 'related'];
    columns.set(col, [...(columns.get(col) ?? []), c]);
  }
  const usedCols = [...columns.keys()].sort();
  const maxRows = Math.max(1, ...[...columns.values()].map((c) => c.length));
  const width = usedCols.length * NODE_W + (usedCols.length - 1) * COL_GAP + 40;
  const height = maxRows * NODE_H + (maxRows - 1) * ROW_GAP + 40;

  const pos = new Map<string, { x: number; y: number }>();
  usedCols.forEach((col, colIndex) => {
    const items = columns.get(col)!;
    const colHeight = items.length * NODE_H + (items.length - 1) * ROW_GAP;
    items.forEach((c, i) => {
      pos.set(c.id, { x: 20 + colIndex * (NODE_W + COL_GAP), y: (height - colHeight) / 2 + i * (NODE_H + ROW_GAP) });
    });
  });

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        className="mx-auto block max-w-none"
        role="group"
        aria-label="Component dependency graph"
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill={GRAPH_EDGE_NEUTRAL} />
          </marker>
        </defs>
        {relationships.map((rel) => {
          const a = pos.get(rel.source_component_id);
          const b = pos.get(rel.target_component_id);
          if (!a || !b) return null;
          const forward = b.x >= a.x;
          const x1 = forward ? a.x + NODE_W : a.x;
          const x2 = forward ? b.x : b.x + NODE_W;
          const y1 = a.y + NODE_H / 2;
          const y2 = b.y + NODE_H / 2;
          const sameCol = a.x === b.x;
          const path = sameCol
            ? `M${a.x + NODE_W} ${y1} C ${a.x + NODE_W + 40} ${y1}, ${b.x + NODE_W + 40} ${y2}, ${b.x + NODE_W} ${y2}`
            : `M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`;
          const declared = rel.provenance.toLowerCase().includes('declared');
          return (
            <g key={rel.id}>
              <path d={path} fill="none" stroke={GRAPH_EDGE_NEUTRAL} strokeWidth={1.6} strokeDasharray={declared ? '5 4' : undefined} markerEnd="url(#arrow)" />
              <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize="10" fill="#94a3b8" fontFamily="Source Code Pro, monospace">
                {rel.relation_type}
              </text>
            </g>
          );
        })}
        {components.map((c) => {
          const p = pos.get(c.id);
          if (!p) return null;
          const role = roles.get(c.id) ?? 'related';
          const style = FILL[role];
          const selected = c.id === selectedId;
          return (
            <g
              key={c.id}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              aria-label={`${c.name}, ${role}`}
              onClick={() => onSelect(c.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(c.id);
                }
              }}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x={p.x}
                y={p.y}
                width={NODE_W}
                height={NODE_H}
                rx={12}
                fill={style.bg}
                stroke={style.border}
                strokeWidth={selected ? 3 : 1.3}
              />
              <text x={p.x + NODE_W / 2} y={p.y + 19} textAnchor="middle" fontSize="12" fontWeight="600" fill={style.text} fontFamily="Source Code Pro, monospace">
                {c.name.length > 20 ? `${c.name.slice(0, 19)}…` : c.name}
              </text>
              <text x={p.x + NODE_W / 2} y={p.y + 34} textAnchor="middle" fontSize="10" fill={style.text}>
                {role}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
