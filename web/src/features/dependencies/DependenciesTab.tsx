import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { KeyValueList } from '@/components/ui/KeyValueList';
import { EmptyState } from '@/components/feedback/StateViews';
import { useAnalysisContext } from '@/features/analysis/analysisContext';
import { DependencyGraph } from './DependencyGraph';
import { componentName, componentRoles, ROLE_LABEL } from '@/domain/analysisView';
import { humanize } from '@/domain/labels';

/**
 * Step 3: microservice relationships and affected components (blast radius).
 * Data: analysis.components + analysis.relationships from GET /analyses/{id}.
 * Provenance is shown for every edge so a declared relationship is never presented
 * as automatically detected (team rule for Person 3/4).
 */
export function DependenciesTab() {
  const { analysis } = useAnalysisContext();
  const roles = componentRoles(analysis);
  const [selectedId, setSelectedId] = useState<string | null>(analysis.components[0]?.id ?? null);
  const selected = analysis.components.find((c) => c.id === selectedId);

  if (analysis.components.length === 0) {
    return <EmptyState title="No components mapped for this analysis.">The change analysis did not map any changed path to a component.</EmptyState>;
  }

  const edgesFor = (id: string) => analysis.relationships.filter((r) => r.source_component_id === id || r.target_component_id === id);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader
            title="Dependency Graph"
            subtitle="Arrow = source calls / depends on target. Dashed = declared relationship (not detected)."
          />
          <DependencyGraph
            components={analysis.components}
            relationships={analysis.relationships}
            roles={roles}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            <Badge tone="error">Modified (direct change)</Badge>
            <Badge tone="warning">Downstream dependency</Badge>
            <Badge tone="info">Upstream caller</Badge>
            <Badge>Related</Badge>
          </div>
        </Card>
        <Card>
          <CardHeader title="Selected Component" />
          {selected ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-sm font-semibold">{selected.name}</p>
                <Badge>{ROLE_LABEL[roles.get(selected.id) ?? 'related']}</Badge>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold">Path mapping</p>
                <KeyValueList data={selected.path_mapping} />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold">Connections</p>
                {edgesFor(selected.id).length === 0 ? (
                  <p className="text-xs italic text-on-surface-muted">No recorded relationships.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {edgesFor(selected.id).map((r) => (
                      <li key={r.id} className="font-mono">
                        {componentName(analysis.components, r.source_component_id)} —{r.relation_type}→{' '}
                        {componentName(analysis.components, r.target_component_id)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-on-surface-muted">Select a node in the graph.</p>
          )}
        </Card>
      </div>

      <section aria-labelledby="rels-heading">
        <h2 id="rels-heading" className="mb-3 text-base font-semibold">Relationships ({analysis.relationships.length})</h2>
        {analysis.relationships.length === 0 ? (
          <EmptyState title="No relationships recorded.">An absent link is reported here rather than invented.</EmptyState>
        ) : (
          <DataTable
            caption="Component relationships"
            rows={analysis.relationships}
            rowKey={(r) => r.id}
            columns={[
              { key: 'source', header: 'Source', render: (r) => <span className="font-mono text-xs">{componentName(analysis.components, r.source_component_id)}</span> },
              { key: 'type', header: 'Relation', render: (r) => <Badge>{humanize(r.relation_type)}</Badge> },
              { key: 'target', header: 'Target', render: (r) => <span className="font-mono text-xs">{componentName(analysis.components, r.target_component_id)}</span> },
              { key: 'prov', header: 'Provenance', render: (r) => <span className="text-xs">{humanize(r.provenance)}</span> },
            ]}
          />
        )}
      </section>
    </div>
  );
}
