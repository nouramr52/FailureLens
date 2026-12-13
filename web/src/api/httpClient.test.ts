import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildUrl, onUnauthorized, request } from './httpClient';
import { ApiError } from './errors';
import { mockFetch, ok, status } from '@/test/helpers';

afterEach(() => vi.unstubAllGlobals());

describe('httpClient', () => {
  it('builds URLs with the API base and drops empty query values', () => {
    expect(buildUrl('/analyses', { project_id: 'p1', commit_id: undefined, x: '' })).toBe('/api/v1/analyses?project_id=p1');
  });

  it('returns parsed JSON and sends cookies', async () => {
    const { fn } = mockFetch({ 'GET /health': ok({ status: 'ok', database: 'connected' }) });
    await expect(request('/health')).resolves.toEqual({ status: 'ok', database: 'connected' });
    expect(fn.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
  });

  it('maps the backend error envelope to ApiError', async () => {
    mockFetch({ 'POST /analyses': status(400, 'Snapshot belongs to another project', 'CROSS_PROJECT_REFERENCE') });
    const error = await request('/analyses', { method: 'POST', body: {} }).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'validation', status: 400, code: 'CROSS_PROJECT_REFERENCE', message: 'Snapshot belongs to another project' });
  });

  it('reports an unreachable backend as a network error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(request('/projects')).rejects.toMatchObject({ kind: 'network' });
  });

  it('treats a dev-proxy 500 without a JSON body as backend unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    await expect(request('/projects')).rejects.toMatchObject({ kind: 'network' });
  });

  it('notifies listeners on 401 unless told not to', async () => {
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    mockFetch({ 'GET /projects': status(401, 'expired', 'UNAUTHORIZED') });
    await request('/projects').catch(() => undefined);
    await request('/projects', { notifyUnauthorized: false }).catch(() => undefined);
    off();
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
