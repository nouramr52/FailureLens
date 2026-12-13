/**
 * Helpers that tag results with where they came from.
 *
 * Rule (team task document): a failed live request is shown as an error.
 * Services NEVER catch a live failure and return demo data instead. Demo data is
 * returned only when VITE_DATA_MODE=demo, or for areas that have no backend
 * endpoint at all (documented per service).
 */
import { appConfig } from '@/config/env';
import { ApiError } from '../errors';
import type { Sourced } from '../types';

export const isDemoMode = () => appConfig.dataMode === 'demo';

export async function live<T>(promise: Promise<T>): Promise<Sourced<T>> {
  return { data: await promise, source: 'live' };
}

export function demo<T>(data: T): Promise<Sourced<T>> {
  // structuredClone so screens can never mutate the shared demo fixtures.
  return Promise.resolve({ data: structuredClone(data), source: 'demo' });
}

export function demoNotFound(entity: string, id: string): Promise<never> {
  return Promise.reject(new ApiError('not_found', `${entity} '${id}' was not found in the demo scenario.`, { status: 404 }));
}
