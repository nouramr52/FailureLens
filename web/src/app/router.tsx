/**
 * All routes in one place. Private routes sit under <ProtectedRoute> + <AppShell>.
 * Analysis and incident tabs are nested routes so each tab has its own URL.
 */
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { AnalysisLayout } from '@/pages/analysis/AnalysisLayout';
import { AnalysisListPage, AnalysisRedirect } from '@/pages/analysis/AnalysisIndexPage';
import { OverviewTab } from '@/features/analysis/OverviewTab';
import { CodeChangesTab } from '@/features/analysis/CodeChangesTab';
import { DependenciesTab } from '@/features/dependencies/DependenciesTab';
import { HypothesesTab } from '@/features/hypotheses/HypothesesTab';
import { RiskTab } from '@/features/risk/RiskTab';
import { ValidationTab } from '@/features/validation/ValidationTab';
import { ReleaseTab } from '@/features/release/ReleaseTab';
import { MonitoringPage } from '@/pages/MonitoringPage';
import { IncidentsPage } from '@/pages/incidents/IncidentsPage';
import {
  IncidentDiagnosisTab,
  IncidentOverviewTab,
  IncidentRemediationTab,
  IncidentReplayTab,
  IncidentTimelineTab,
} from '@/features/incidents/IncidentTabs';
import { KnowledgeBasePage } from '@/pages/KnowledgeBasePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const incidentTabs: RouteObject[] = [
  { path: 'overview', element: <IncidentOverviewTab /> },
  { path: 'diagnosis', element: <IncidentDiagnosisTab /> },
  { path: 'timeline', element: <IncidentTimelineTab /> },
  { path: 'replay', element: <IncidentReplayTab /> },
  { path: 'remediation', element: <IncidentRemediationTab /> },
];

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'analyses', element: <AnalysisListPage /> },
          { path: 'analysis', element: <AnalysisRedirect /> },
          {
            path: 'analysis/:analysisId',
            element: <AnalysisLayout />,
            children: [
              { index: true, element: <Navigate to="overview" replace /> },
              { path: 'overview', element: <OverviewTab /> },
              { path: 'changes', element: <CodeChangesTab /> },
              { path: 'dependencies', element: <DependenciesTab /> },
              { path: 'hypotheses', element: <HypothesesTab /> },
              { path: 'risk', element: <RiskTab /> },
              { path: 'validation', element: <ValidationTab /> },
              { path: 'release', element: <ReleaseTab /> },
            ],
          },
          { path: 'monitoring', element: <MonitoringPage /> },
          { path: 'incidents', element: <IncidentsPage /> },
          { path: 'incidents/:incidentId', element: <IncidentsPage />, children: incidentTabs },
          { path: 'knowledge', element: <KnowledgeBasePage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
