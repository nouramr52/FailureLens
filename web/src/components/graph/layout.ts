/**
 * Tiny left-to-right layered layout for small graphs (≤ ~12 nodes).
 * Column = longest distance from a node with no incoming edge; nodes in a column are
 * spread evenly over the height. Good enough for service topologies and the
 * knowledge graph; use a real layout engine (e.g. React Flow + dagre) for big graphs.
 */
export interface LayoutOptions {
  width: number;
  height: number;
  nodeWidth: number;
  nodeHeight: number;
  /** Horizontal padding at the left/right edges. */
  padX?: number;
}

export function layeredLayout(ids: string[], edges: { from: string; to: string }[], opts: LayoutOptions) {
  const { width, height, nodeWidth, nodeHeight, padX = 40 } = opts;
  const depth = new Map<string, number>(ids.map((id) => [id, 0]));
  // Relax edges repeatedly (graphs are tiny, cycles are capped by ids.length passes).
  for (let pass = 0; pass < ids.length; pass++) {
    let changed = false;
    for (const e of edges) {
      const d = (depth.get(e.from) ?? 0) + 1;
      if (depth.has(e.to) && d > depth.get(e.to)! && d < ids.length) {
        depth.set(e.to, d);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const columns = new Map<number, string[]>();
  for (const id of ids) columns.set(depth.get(id)!, [...(columns.get(depth.get(id)!) ?? []), id]);
  const colCount = Math.max(...columns.keys()) + 1;
  const colStep = colCount > 1 ? (width - padX * 2 - nodeWidth) / (colCount - 1) : 0;

  const positions = new Map<string, { x: number; y: number }>();
  for (const [col, members] of columns) {
    const slot = height / members.length;
    members.forEach((id, row) => {
      positions.set(id, {
        x: colCount > 1 ? padX + col * colStep : (width - nodeWidth) / 2,
        y: slot * row + (slot - nodeHeight) / 2,
      });
    });
  }
  return positions;
}
