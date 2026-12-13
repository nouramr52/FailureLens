import { request } from '../httpClient';
import { ENDPOINTS, paths } from '../endpoints';
import type { Component, ComponentRelationship, Project, Sourced } from '../types';
import { demo, demoNotFound, isDemoMode, live } from './source';
import { demoAnalyses, demoProjects } from '@/demo/demoData';

/** GET /projects (backend: newest first). */
export function listProjects(): Promise<Sourced<Project[]>> {
  if (isDemoMode()) return demo(demoProjects);
  return live(request<Project[]>(ENDPOINTS.projects.path));
}

/** GET /projects/{id} */
export function getProject(projectId: string): Promise<Sourced<Project>> {
  if (isDemoMode()) {
    const project = demoProjects.find((p) => p.id === projectId);
    return project ? demo(project) : demoNotFound('Project', projectId);
  }
  return live(request<Project>(paths.project(projectId)));
}

/** GET /projects/{id}/components */
export function listProjectComponents(projectId: string): Promise<Sourced<Component[]>> {
  if (isDemoMode()) return demo(demoAnalyses.filter((a) => a.project_id === projectId).flatMap((a) => a.components));
  return live(request<Component[]>(paths.projectComponents(projectId)));
}

/** GET /projects/{id}/component_relationships — the full project graph (not only one analysis). */
export function listProjectRelationships(projectId: string): Promise<Sourced<ComponentRelationship[]>> {
  if (isDemoMode()) return demo(demoAnalyses.filter((a) => a.project_id === projectId).flatMap((a) => a.relationships));
  return live(request<ComponentRelationship[]>(paths.projectRelationships(projectId)));
}
