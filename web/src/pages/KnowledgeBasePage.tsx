import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageBody, PageHeader, ScenarioPill } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { NodeGraph, type GraphEdge, type GraphNode } from '@/components/graph/NodeGraph';
import { layeredLayout } from '@/components/graph/layout';
import { DemoDataBadge, EmptyState, QueryView } from '@/components/feedback/StateViews';
import { WorkflowNav } from '@/features/analysis/WorkflowNav';
import { useKnowledgeSearch } from '@/hooks/queries';
import type { KnowledgeEntry, Tone } from '@/domain/types';
import { cn } from '@/utils/cn';

const VERIFICATION: Record<KnowledgeEntry['verification'], { label: string; tone: Tone; causeLabel: string; graphLabel: string }> = {
  verified_root_cause: { label: 'Verified Root Cause', tone: 'success', causeLabel: 'Confirmed Root Cause', graphLabel: 'Verified Root Cause' },
  validated_solution: { label: 'Validated Solution', tone: 'success', causeLabel: 'Confirmed Root Cause', graphLabel: 'Validated Solution' },
  unverified_hypothesis: { label: 'Previous Hypothesis (Unverified)', tone: 'secondary', causeLabel: 'Suspected Cause', graphLabel: 'Unverified Hypothesis' },
};

/** "Open INC-862" → "INC-862": the graph shows the linked record's ID. */
const linkTargetId = (label: string) => label.replace(/^Open\s+/i, '');

const GRAPH = { width: 1000, height: 260, kbW: 230, kbH: 86, refW: 240, refH: 78 };

/**
 * Graph of knowledge entries and the incidents / analyses they came from.
 * Solid green = verified knowledge, dashed purple = unverified hypothesis.
 */
function KnowledgeGraph({ entries }: { entries: KnowledgeEntry[] }) {
  const refs = new Map<string, string>(); // id -> route
  const rawEdges: { from: string; to: string; verified: boolean }[] = [];
  for (const e of entries) {
    for (const l of e.links) {
      const id = linkTargetId(l.label);
      refs.set(id, l.to);
      rawEdges.push({ from: e.id, to: id, verified: e.verification !== 'unverified_hypothesis' });
    }
  }
  const ids = [...entries.map((e) => e.id), ...refs.keys()];
  const positions = layeredLayout(ids, rawEdges, {
    width: GRAPH.width,
    height: Math.max(GRAPH.height, refs.size * 95),
    nodeWidth: GRAPH.refW,
    nodeHeight: GRAPH.refH,
    padX: 30,
  });
  const height = Math.max(GRAPH.height, refs.size * 95);

  const nodes: GraphNode[] = [
    ...entries.map((e) => ({
      id: e.id,
      ...positions.get(e.id)!,
      w: GRAPH.kbW,
      h: GRAPH.kbH,
      title: e.id,
      subtitle: VERIFICATION[e.verification].graphLabel,
      tone: e.verification === 'unverified_hypothesis' ? ('secondary' as const) : ('success' as const),
      mono: true,
      label: `${e.id}: ${e.title} (${VERIFICATION[e.verification].label})`,
    })),
    ...[...refs.entries()].map(([id, to]) => ({
      id,
      ...positions.get(id)!,
      w: GRAPH.refW,
      h: GRAPH.refH,
      title: id,
      tone: id.startsWith('INC') ? ('info' as const) : ('accent' as const),
      mono: true,
      href: to,
      label: `Open ${id}`,
    })),
  ];
  const edges: GraphEdge[] = rawEdges.map((e) => ({
    from: e.from,
    to: e.to,
    tone: e.verified ? (e.to.startsWith('INC') ? 'info' : 'accent') : 'secondary',
    dashed: !e.verified,
    animated: !e.verified,
  }));
  return <NodeGraph ariaLabel="Knowledge graph linking entries to incidents and analyses" width={GRAPH.width} height={height} nodes={nodes} edges={edges} titleSize={18} />;
}

/**
 * Step 10: searchable archive of incidents, confirmed causes and validated solutions.
 * The query lives in the URL (?q=) so searches are shareable. No backend search
 * endpoint exists yet; results are DEMO DATA filtered in the browser.
 */
export function KnowledgeBasePage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [input, setInput] = useState(urlQuery);
  const results = useKnowledgeSearch(urlQuery);

  // Debounce typing into the URL so every keystroke does not trigger a search.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (input !== urlQuery) setParams(input ? { q: input } : {}, { replace: true });
    }, 250);
    return () => clearTimeout(handle);
  }, [input, urlQuery, setParams]);

  return (
    <>
      <PageHeader
        title="Connected Knowledge Graph"
        subtitle="Linking confirmed root causes, previous hypotheses, and validated solutions across analyses and incidents"
        actions={
          <div className="flex h-11 w-full items-center gap-3 rounded-full border border-outline-variant bg-surface-bright px-4 focus-within:border-accent sm:w-80">
            <Icon name="search" size={18} className="shrink-0 text-accent" />
            <label htmlFor="kb-search" className="sr-only">
              Search the knowledge base
            </label>
            <input
              id="kb-search"
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Filter knowledge nodes…"
              className="h-full w-full bg-transparent text-[13px] text-on-surface placeholder:text-outline focus:outline-none"
            />
          </div>
        }
      />
      <PageBody>
        <QueryView
          query={results}
          loadingLabel="Searching…"
          isEmpty={(list) => list.length === 0}
          empty={<EmptyState title={`No entries match “${urlQuery}”.`}>Try a service name, an incident ID or a symptom such as “timeout”.</EmptyState>}
        >
          {(entries, source) => (
            <>
              <Card className="min-w-0 px-3 py-4 sm:px-6">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-on-surface-muted sm:px-0">
                  <span>
                    {entries.length} entr{entries.length === 1 ? 'y' : 'ies'}
                    {urlQuery && <> matching “{urlQuery}”</>} • select an incident or analysis node to open it
                  </span>
                  {source === 'demo' && <ScenarioPill>DEMO DATA • no knowledge-search endpoint yet</ScenarioPill>}
                </div>
                <KnowledgeGraph entries={entries} />
              </Card>

              <div className="grid gap-6 lg:grid-cols-2">
                {entries.map((e) => {
                  const v = VERIFICATION[e.verification];
                  return (
                    <article key={e.id} className={cn('min-w-0 border-l-2 pl-6', v.tone === 'success' ? 'border-success' : 'border-secondary')}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn('font-mono text-xs', v.tone === 'success' ? 'text-accent' : 'text-secondary')}>{e.id}</span>
                          <Badge tone={v.tone}>{v.label}</Badge>
                          {source === 'demo' && <DemoDataBadge />}
                        </div>
                        <div className="flex flex-wrap gap-4">
                          {e.links.map((l) => (
                            <Link key={l.to} to={l.to} className="text-[13px] font-semibold text-primary hover:underline" aria-label={l.label}>
                              {linkTargetId(l.label)}
                            </Link>
                          ))}
                        </div>
                      </div>
                      <h2 className="mt-3 text-base font-semibold text-white">{e.title}</h2>
                      <p className="mt-2 text-sm leading-6 text-on-surface-muted">
                        <strong className="font-semibold text-on-surface">{v.causeLabel}:</strong> {e.cause}
                      </p>
                      <p className="mt-2 text-xs leading-5 text-on-surface-muted">
                        {e.solution && (
                          <>
                            <strong className="text-on-surface">Validated Solution:</strong> {e.solution} •{' '}
                          </>
                        )}
                        <strong className="text-on-surface">Components:</strong> <span className="font-mono">{e.components.join(', ')}</span> • Source:{' '}
                        <span className="font-mono">{e.source}</span>
                      </p>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </QueryView>
        <WorkflowNav previous={{ to: '/incidents', label: 'Incident Investigation' }} next={{ to: '/dashboard', label: 'Back to Dashboard' }} />
      </PageBody>
    </>
  );
}
