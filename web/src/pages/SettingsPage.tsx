import { useState } from 'react';
import { PageBody } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { FormAlert } from '@/components/ui/FormFields';
import { DemoDataBadge, ErrorState, LoadingState, QueryView } from '@/components/feedback/StateViews';
import { useHealth, useProjectSettings } from '@/hooks/queries';
import { appConfig } from '@/config/env';
import { cn } from '@/utils/cn';
import { ENDPOINTS } from '@/api/endpoints';
import type { ExtensionToken } from '@/domain/types';

/** Shows backend connectivity and which endpoints exist — useful for teammates integrating. */
function BackendConnectionCard() {
  const health = useHealth();
  return (
    <Card>
      <CardHeader title="Backend Connection" subtitle={`API base URL: ${appConfig.apiBaseUrl} • data mode: ${appConfig.dataMode} • auth mode: ${appConfig.authMode}`} />
      {health.isPending && <LoadingState label="Checking GET /health…" className="py-2" />}
      {health.isError && <ErrorState error={health.error} onRetry={() => void health.refetch()} />}
      {health.data && (
        <p className="text-sm">
          <Badge tone="success">Connected</Badge> API status <code className="font-mono">{health.data.status}</code>, database{' '}
          <code className="font-mono">{health.data.database}</code>
        </p>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-semibold text-primary">Endpoint availability</summary>
        <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
          {Object.entries(ENDPOINTS).map(([name, info]) => (
            <li key={name} className="flex items-center justify-between gap-2 rounded bg-surface-low px-2 py-1">
              <code className="font-mono">{info.path}</code>
              <Badge tone={info.status === 'implemented' ? 'success' : info.status === 'proposed' ? 'warning' : 'neutral'}>{info.status}</Badge>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

/**
 * Settings: backend connection, project members, environments and their lock state,
 * and VS Code extension tokens. Members/environments/tokens are DEMO DATA (no endpoint).
 */
export function SettingsPage() {
  const settings = useProjectSettings();
  const [revokeTarget, setRevokeTarget] = useState<ExtensionToken | null>(null);
  const [revokeNotice, setRevokeNotice] = useState<string | null>(null);

  return (
    <>
      <PageBody>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] xl:gap-8">
          <div className="min-w-0 space-y-6">
            <div>
              <h1 className="font-display text-[22px] font-medium tracking-tight text-white sm:text-[26px]">Environment Locks &amp; Extension Access</h1>
              <p className="mt-1 text-[13px] text-on-surface-muted">Control deployment gates, staging targets, and VS Code extension tokens</p>
            </div>
            <QueryView query={settings} loadingLabel="Loading settings…">
              {(s) => (
                <>
                  <Card>
                    <CardHeader title="Registered Environments" actions={<DemoDataBadge />} />
                    <div className="grid gap-4 md:grid-cols-2">
                      {s.environments.map((env) => (
                        <div
                          key={env.name}
                          className={cn(
                            'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3.5',
                            env.locked ? 'border-error/50 bg-[#1a0d12]' : 'border-accent/30 bg-surface-low',
                          )}
                        >
                          <div className="min-w-0">
                            <p className={cn('truncate font-mono text-[13px]', env.locked ? 'text-error' : 'text-accent')}>{env.name}</p>
                            <p className="text-xs text-on-surface-muted">{env.status}</p>
                          </div>
                          <Badge tone={env.locked ? 'error' : 'success'} title={env.lockReason}>
                            {env.locked ? 'Locked' : 'Unlocked'}
                          </Badge>
                          {env.locked && env.lockReason && <p className="w-full text-[11px] text-on-surface-muted">Reason: {env.lockReason}</p>}
                        </div>
                      ))}
                    </div>
                  </Card>

                  <Card>
                    {revokeNotice && <div className="mb-4"><FormAlert tone="info">{revokeNotice}</FormAlert></div>}
                    <div className="space-y-5">
                      {s.tokens.map((t) => (
                        <div key={t.id} className="flex flex-wrap items-center justify-between gap-4">
                          <div className="min-w-0">
                            <h2 className="flex flex-wrap items-center gap-2 font-display text-[17px] font-medium text-white">
                              VS Code Extension Token <DemoDataBadge />
                            </h2>
                            <p className="mt-1 break-all font-mono text-[13px] text-accent">{t.maskedValue}</p>
                            <p className="text-xs text-on-surface-muted">
                              {t.device} • {t.lastUsed}
                            </p>
                          </div>
                          <Button variant="destructive" onClick={() => setRevokeTarget(t)}>
                            Revoke Token
                          </Button>
                        </div>
                      ))}
                    </div>
                  </Card>
                </>
              )}
            </QueryView>
            <BackendConnectionCard />
          </div>

          <QueryView query={settings} loadingLabel="Loading members…">
            {(s) => (
              <Card className="self-start">
                <CardHeader title={`Project Members (${s.projectName})`} actions={<DemoDataBadge />} />
                <ul className="divide-y divide-outline-variant">
                  {s.members.map((m, i) => (
                    <li key={m.email} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">{m.name}</p>
                        <p className="truncate text-xs text-on-surface-muted">{m.email}</p>
                      </div>
                      <Badge tone={i === 0 ? 'info' : 'neutral'}>
                        {m.role}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </QueryView>
        </div>
        <ConfirmDialog
          open={revokeTarget !== null}
          title="Revoke extension token?"
          confirmLabel="Revoke (demo)"
          confirmVariant="destructive"
          onCancel={() => setRevokeTarget(null)}
          onConfirm={() => {
            setRevokeNotice(`Demo interaction only: token ${revokeTarget?.maskedValue} was NOT revoked — the backend has no token endpoint yet.`);
            setRevokeTarget(null);
          }}
        >
          The VS Code extension using <code className="font-mono">{revokeTarget?.maskedValue}</code> will stop syncing. This cannot be undone.
        </ConfirmDialog>
      </PageBody>
    </>
  );
}
