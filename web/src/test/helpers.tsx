/**
 * Test helpers: a programmable fetch mock and an app renderer on a memory router.
 */
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { vi } from 'vitest';
import { routes } from '@/app/router';
import { AppProviders, createQueryClient } from '@/app/providers';

type Handler = (init: RequestInit | undefined) => { status: number; body?: unknown } | Promise<{ status: number; body?: unknown }>;

/**
 * Installs a fetch mock. Keys are "METHOD /path" relative to /api/v1, e.g. "GET /users/me".
 * Unmatched requests answer 404 with the backend's error envelope.
 */
export function mockFetch(handlers: Record<string, Handler>) {
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const handler = handlers[`${method} ${path}`];
    const result = handler ? await handler(init) : { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not Found', details: [] } } };
    return new Response(result.body === undefined ? '' : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return { fn, calls };
}

export function renderApp(initialPath: string) {
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  const utils = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...utils, router };
}

export const ok = (body: unknown) => () => ({ status: 200, body });
export const status = (code: number, message = 'error', errorCode = 'ERROR') => () => ({
  status: code,
  body: { error: { code: errorCode, message, details: [] } },
});
