import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthGuard } from '../components/guards/AuthGuard';
import { AppLayout } from '../components/layout/AppLayout';

export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: async () => ({ Component: (await import('../pages/Login')).Login }),
  },
  {
    path: '/forgot-password',
    lazy: async () => ({ Component: (await import('../pages/ForgotPassword')).ForgotPassword }),
  },
  {
    path: '/reset-password',
    lazy: async () => ({ Component: (await import('../pages/ResetPassword')).ResetPassword }),
  },
  {
    path: '/',
    element: (
      <AuthGuard>
        <AppLayout />
      </AuthGuard>
    ),
    children: [
      {path:'operations',lazy:async()=>({Component:(await import('../pages/Operations')).Operations})},
      {path:'integrations',lazy:async()=>({Component:(await import('../pages/Integrations')).Integrations})},
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        lazy: async () => ({ Component: (await import('../pages/Dashboard')).Dashboard }),
      },
      {
        path: 'users',
        lazy: async () => ({ Component: (await import('../pages/Users')).Users }),
      },
      {
        path: 'roles',
        lazy: async () => ({ Component: (await import('../pages/Roles')).Roles }),
      },
      {
        path: 'data-sources',
        lazy: async () => ({ Component: (await import('../pages/DataSources')).DataSources }),
      },
      {
        path: 'data-import',
        lazy: async () => ({ Component: (await import('../pages/DataImport')).DataImport }),
      },
      {
        path: 'data-quality',
        lazy: async () => ({ Component: (await import('../pages/DataQuality')).DataQuality }),
      },
      {
        path: 'ontology',
        lazy: async () => ({ Component: (await import('../pages/Ontology')).Ontology }),
      },
      {
        path: 'monitoring',
        lazy: async () => ({ Component: (await import('../pages/Monitoring')).Monitoring }),
      },
      {
        path: 'audit-logs',
        lazy: async () => ({ Component: (await import('../pages/AuditLogs')).AuditLogs }),
      },
      {
        path: 'remote-agents',
        lazy: async () => ({ Component: (await import('../pages/RemoteAgents')).RemoteAgents }),
      },
      {
        path: 'security',
        lazy: async () => ({ Component: (await import('../pages/Security')).Security }),
      },
      {
        path: 'surveillance',
        lazy: async () => ({ Component: (await import('../pages/Surveillance')).Surveillance }),
      },
      {
        path: 'command',
        lazy: async () => ({ Component: (await import('../pages/Command')).Command }),
      },
      {
        path: 'threat-intel',
        lazy: async () => ({ Component: (await import('../pages/ThreatIntel')).ThreatIntel }),
      },
      {
        path: 'pentest',
        lazy: async () => ({ Component: (await import('../pages/Pentest')).Pentest }),
      },
      {
        path: 'settings',
        lazy: async () => ({ Component: (await import('../pages/Settings')).Settings }),
      },
      {
        path: 'alert-center',
        lazy: async () => ({ Component: (await import('../pages/AlertCenter')).AlertCenter }),
      },
      {
        path: 'patterns',
        lazy: async () => ({ Component: (await import('../pages/Patterns')).Patterns }),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);
