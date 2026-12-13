import { request } from '../httpClient';
import { ENDPOINTS } from '../endpoints';
import type { HealthStatus } from '../types';

/** GET /api/v1/health — always live (used by Settings to show backend connectivity). */
export function checkHealth(): Promise<HealthStatus> {
  return request<HealthStatus>(ENDPOINTS.health.path, { notifyUnauthorized: false });
}
