import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { KeyValueList, Code } from '@/components/ui/KeyValueList';
import { EmptyState, UnknownValue } from '@/components/feedback/StateViews';
import { useAnalysisContext } from './analysisContext';
import { lineTotals, normalizeChangedFiles } from '@/domain/analysisView';
import { humanize } from '@/domain/labels';
import { shortId } from '@/utils/format';
import { cn } from '@/utils/cn';

/** Renders a unified diff as plain text with +/- line colouring (never as HTML). */
function DiffView({ patch }: { patch: string }) {
  return (
    <pre className="max-h-[420px] overflow-auto rounded-lg bg-sidebar p-4 font-mono text-[12px] leading-5 text-slate-200">
      {patch.split('\n').map((line, i) => (
        <div
          key={i}
          className={cn(
            line.startsWith('+') && !line.startsWith('+++') && 'bg-emerald-500/10 text-emerald-300',
            line.startsWith('-') && !line.startsWith('---') && 'bg-red-500/10 text-red-300',
            line.startsWith('@@') && 'text-sky-300',
          )}
        >
          {line || ' '}
        </div>
      ))}
    </pre>
  );
}

/** Step 2: modified files, commit range, diff details and the configuration snapshot. */
export function CodeChangesTab() {
  const { analysis } = useAnalysisContext();
  const { change_set: changeSet, snapshot } = analysis;
  const files = normalizeChangedFiles(changeSet.changed_files);
  const totals = lineTotals(files);
  const { patch, ...details } = changeSet.diff_details as Record<string, unknown>;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Commit Range" subtitle={`Change kind: ${humanize(changeSet.change_kind)}`} />
        <div className="flex min-w-0 flex-wrap items-center gap-2 font-mono text-[13px]">
          <Code className="rounded bg-surface-low px-2 py-1">{shortId(changeSet.base_commit, 10)}</Code>
          <span aria-hidden="true">→</span>
          <Code className="rounded bg-surface-low px-2 py-1">{shortId(changeSet.head_commit, 10)}</Code>
          {totals && (
            <span className="ml-2 text-xs">
              <span className="text-success">+{totals.additions}</span> / <span className="text-error">-{totals.deletions}</span> lines
            </span>
          )}
        </div>
      </Card>

      <section aria-labelledby="files-heading">
        <h2 id="files-heading" className="mb-3 text-base font-semibold">Modified Files ({files.length})</h2>
        {files.length === 0 ? (
          <EmptyState title="No changed files recorded in this change set." />
        ) : (
          <DataTable
            caption="Modified files"
            rows={files}
            rowKey={(f) => f.path}
            columns={[
              { key: 'path', header: 'File', render: (f) => <Code>{f.path}</Code> },
              { key: 'category', header: 'Category', render: (f) => (f.category ? <Badge>{humanize(f.category)}</Badge> : <UnknownValue reason="not classified" />) },
              {
                key: 'lines',
                header: 'Lines',
                render: (f) =>
                  f.additions === null ? (
                    <UnknownValue reason="not recorded" />
                  ) : (
                    <span className="font-mono text-xs">
                      <span className="text-success">+{f.additions}</span> / <span className="text-error">-{f.deletions}</span>
                    </span>
                  ),
              },
            ]}
          />
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title="Diff Details" subtitle="As recorded by the change analysis (Person 3)" />
          <KeyValueList data={details} />
        </Card>
        <Card className="min-w-0">
          <CardHeader title="Configuration Snapshot" subtitle={`Snapshot ${shortId(snapshot.id, 20)} • commit ${shortId(snapshot.commit_id, 10)}`} />
          <KeyValueList data={snapshot.config} emptyText="No configuration captured." />
          <div className="mt-4">
            <p className="text-xs font-semibold text-on-surface">Missing fields</p>
            {snapshot.missing_fields.length === 0 ? (
              <p className="text-xs text-on-surface-muted">None reported.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {snapshot.missing_fields.map((f) => (
                  <li key={f} className="text-xs">
                    <Code>{f}</Code> — <UnknownValue reason="not collected" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      {typeof patch === 'string' && patch && (
        <Card className="min-w-0">
          <CardHeader title="Unified Diff" />
          <DiffView patch={patch} />
        </Card>
      )}
    </div>
  );
}
