/**
 * Read-only helpers that turn a backend Analysis into display values.
 * They only reshape what the backend sent; they never predict or score anything.
 */
import type { Analysis, Component, ComponentRelationship, RiskPrediction } from '@/api/types';
import { getAnalysisMeta } from '@/api/services/demoOnlyServices';
import { shortId } from '@/utils/format';

export interface ChangedFile {
  path: string;
  additions: number | null;
  deletions: number | null;
  category: string | null;
}

/** changed_files is free-form JSON (Person 3 owns it): accept strings or {path|file, additions, deletions}. */
export function normalizeChangedFiles(files: unknown[]): ChangedFile[] {
  return files.flatMap((entry): ChangedFile[] => {
    if (typeof entry === 'string') return [{ path: entry, additions: null, deletions: null, category: null }];
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const path = (e.path ?? e.file ?? e.filename) as string | undefined;
      if (!path) return [];
      const num = (v: unknown) => (typeof v === 'number' ? v : null);
      return [{
        path,
        additions: num(e.additions ?? e.added_lines ?? e.la),
        deletions: num(e.deletions ?? e.deleted_lines ?? e.ld),
        category: typeof e.category === 'string' ? e.category : typeof e.kind === 'string' ? e.kind : null,
      }];
    }
    return [];
  });
}

export function lineTotals(files: ChangedFile[]): { additions: number; deletions: number } | null {
  if (files.length === 0 || files.some((f) => f.additions === null || f.deletions === null)) return null;
  return files.reduce((acc, f) => ({ additions: acc.additions + (f.additions ?? 0), deletions: acc.deletions + (f.deletions ?? 0) }), { additions: 0, deletions: 0 });
}

export function analysisDisplayId(analysis: Pick<Analysis, 'id'>): string {
  return getAnalysisMeta(analysis.id)?.displayId ?? shortId(analysis.id);
}

/** Title: demo metadata, else the change summary from diff_details, else the change kind. */
export function analysisTitle(analysis: Analysis): string {
  const meta = getAnalysisMeta(analysis.id);
  if (meta) return meta.title;
  const summary = analysis.change_set.diff_details?.summary;
  return typeof summary === 'string' && summary ? summary : analysis.change_set.change_kind;
}

export function commitLabel(analysis: Analysis): string {
  return shortId(analysis.snapshot.commit_id || analysis.change_set.head_commit, 7);
}

export type ComponentRole = 'modified' | 'downstream' | 'upstream' | 'related';

/**
 * Role of each component relative to the change, for display only:
 *  - modified:   one of its mapped files appears in changed_files (direct change)
 *  - downstream: a modified component depends on it (edge modified -> X)
 *  - upstream:   it depends on a modified component (edge X -> modified)
 *  - related:    affected by the analysis but no direct edge to a modified component
 * Direction follows Person 3's rule: "Checkout depends on Payment" is edge checkout -> payment.
 */
export function componentRoles(analysis: Analysis): Map<string, ComponentRole> {
  const changed = new Set(normalizeChangedFiles(analysis.change_set.changed_files).map((f) => f.path));
  const roles = new Map<string, ComponentRole>();
  const modified = new Set<string>();

  for (const c of analysis.components) {
    const mapping = c.path_mapping as { files?: unknown; root?: unknown };
    const files = Array.isArray(mapping.files) ? (mapping.files as string[]) : [];
    const root = typeof mapping.root === 'string' ? mapping.root.replace(/\/$/, '') + '/' : null;
    const isModified = files.some((f) => changed.has(f)) || (root !== null && [...changed].some((p) => p.startsWith(root) && files.length === 0));
    if (isModified) modified.add(c.id);
  }
  for (const c of analysis.components) roles.set(c.id, modified.has(c.id) ? 'modified' : 'related');
  for (const r of analysis.relationships) {
    if (modified.has(r.source_component_id) && !modified.has(r.target_component_id)) roles.set(r.target_component_id, 'downstream');
    if (modified.has(r.target_component_id) && !modified.has(r.source_component_id) && roles.get(r.source_component_id) !== 'downstream')
      roles.set(r.source_component_id, 'upstream');
  }
  return roles;
}

export const ROLE_LABEL: Record<ComponentRole, string> = {
  modified: 'Modified',
  downstream: 'Downstream',
  upstream: 'Upstream',
  related: 'Related',
};

export function componentName(components: Component[], id: string): string {
  return components.find((c) => c.id === id)?.name ?? shortId(id);
}

export function relationshipLabel(rel: ComponentRelationship, components: Component[]): string {
  return `${componentName(components, rel.source_component_id)} → ${componentName(components, rel.target_component_id)}`;
}

/** Latest prediction for a snapshot. Backend returns insertion order; we take the last one. */
export function latestPrediction(predictions: RiskPrediction[], snapshotId: string): RiskPrediction | undefined {
  const matching = predictions.filter((p) => p.snapshot_id === snapshotId);
  return matching[matching.length - 1];
}
