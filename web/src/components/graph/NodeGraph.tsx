import { useNavigate } from 'react-router-dom';
import { GRAPH_TONES, type GraphTone } from './graphTheme';

export interface GraphNode {
  id: string;
  /** Top-left corner in viewBox units. */
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  subtitle?: string;
  tone: GraphTone;
  /** Use the monospace font for the title (service names, IDs). */
  mono?: boolean;
  /** Internal route opened when the node is activated. */
  href?: string;
  /** Accessible description; defaults to "title, subtitle". */
  label?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  tone: GraphTone;
  dashed?: boolean;
  /** Animate the dashes (flow). Disabled automatically for reduced motion via CSS. */
  animated?: boolean;
}

interface NodeGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** viewBox size; the SVG scales to its container width. */
  width: number;
  height: number;
  ariaLabel: string;
  /** Below this container width the graph scrolls inside its card instead of shrinking text. */
  minWidth?: number;
  titleSize?: number;
  /** Largest rendered width in px, so the graph does not grow huge on wide screens. */
  maxWidth?: number;
}

/**
 * Small node-and-edge diagram used by the Monitoring topology and the Knowledge graph.
 * Positions are supplied by the caller (fixed layouts for a handful of nodes); edges
 * join the facing sides of two nodes. Nodes with `href` are keyboard-focusable links.
 */
export function NodeGraph({ nodes, edges, width, height, ariaLabel, minWidth = 560, titleSize = 15, maxWidth = 1100 }: NodeGraphProps) {
  const navigate = useNavigate();
  const byId = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className="overflow-x-auto [scrollbar-width:thin]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block h-auto w-full"
        style={{ minWidth, maxWidth }}
        role="group"
        aria-label={ariaLabel}
      >
        {edges.map((edge) => {
          const a = byId.get(edge.from);
          const b = byId.get(edge.to);
          if (!a || !b) return null;
          const forward = b.x >= a.x + a.w;
          const x1 = forward ? a.x + a.w : a.x + a.w / 2;
          const y1 = forward ? a.y + a.h / 2 : a.y + a.h;
          const x2 = forward ? b.x : b.x + b.w / 2;
          const y2 = forward ? b.y + b.h / 2 : b.y;
          const tone = GRAPH_TONES[edge.tone];
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={tone.stroke}
              strokeWidth={edge.dashed ? 2.2 : 2.6}
              strokeDasharray={edge.dashed ? '7 6' : undefined}
              strokeLinecap="round"
              className={edge.animated ? 'animate-dash' : undefined}
            />
          );
        })}
        {nodes.map((node) => {
          const tone = GRAPH_TONES[node.tone];
          const interactive = Boolean(node.href);
          const open = () => node.href && navigate(node.href);
          const cx = node.x + node.w / 2;
          const hasSub = Boolean(node.subtitle);
          return (
            <g
              key={node.id}
              role={interactive ? 'link' : 'img'}
              tabIndex={interactive ? 0 : undefined}
              aria-label={node.label ?? [node.title, node.subtitle].filter(Boolean).join(', ')}
              onClick={interactive ? open : undefined}
              onKeyDown={
                interactive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        open();
                      }
                    }
                  : undefined
              }
              className={interactive ? 'cursor-pointer outline-none transition-opacity hover:opacity-90 focus-visible:opacity-80' : undefined}
            >
              <rect x={node.x} y={node.y} width={node.w} height={node.h} rx={14} fill={tone.fill} stroke={tone.stroke} strokeWidth={2.4} />
              <text
                x={cx}
                y={node.y + node.h / 2 + (hasSub ? -4 : titleSize / 3)}
                textAnchor="middle"
                fontSize={titleSize}
                fill={tone.text}
                fontFamily={node.mono ? 'Source Code Pro, monospace' : 'Instrument Sans, sans-serif'}
              >
                {node.title}
              </text>
              {hasSub && (
                <text x={cx} y={node.y + node.h / 2 + titleSize} textAnchor="middle" fontSize={titleSize - 2} fill={tone.sub} fontFamily="Instrument Sans, sans-serif">
                  {node.subtitle}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
