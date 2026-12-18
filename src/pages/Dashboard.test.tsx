import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard } from './Dashboard';
import { sensorsApi } from '../api/sensors';
import { militaryApi } from '../api/military';
import { usersApi } from '../api/users';
import { entitiesApi } from '../api/entities';
import { monitoringApi } from '../api/monitoring';
import { securityApi } from '../api/security';
import { useLiveAlerts } from '../hooks/useLiveAlerts';
import { useLocaleStore } from '../store/localeStore';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AreaChart: () => null,
  Area: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => null,
}));
vi.mock('../api/sensors', () => ({ sensorsApi: { stats: vi.fn() } }));
vi.mock('../api/military', () => ({ militaryApi: { stats: vi.fn() } }));
vi.mock('../api/users', () => ({ usersApi: { getUsers: vi.fn() } }));
vi.mock('../api/entities', () => ({ entitiesApi: { getEntityTypes: vi.fn() } }));
vi.mock('../api/monitoring', () => ({ monitoringApi: { getMetricsHistory: vi.fn(), getServices: vi.fn() } }));
vi.mock('../api/security', () => ({ securityApi: { listIncidents: vi.fn() } }));
vi.mock('../hooks/useLiveAlerts', () => ({ useLiveAlerts: vi.fn() }));

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <Dashboard />
    </QueryClientProvider>
  );
}

describe('Dashboard page', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('en');
    vi.mocked(sensorsApi.stats).mockResolvedValue({ total: 6, online: 5, degraded: 0, offline: 1, detections_24h: 12, identified_hits: 3 });
    vi.mocked(militaryApi.stats).mockResolvedValue({ units: 4, units_ready: 4, threats: 7, critical_threats: 2, active_missions: 2 });
    vi.mocked(usersApi.getUsers).mockResolvedValue([
      { id: 'u1', name: 'Admin', email: 'admin@platform.io', role: 'admin', status: 'active', clearance: 'TOP_SECRET', department: 'HQ', createdAt: '2026-01-01', lastLogin: '2026-12-18', lastIp: '127.0.0.1', mfaEnabled: true, sessionCount: 1 },
    ]);
    vi.mocked(entitiesApi.getEntityTypes).mockResolvedValue([
      { id: 'et-person', name: 'Person', icon: '👤', color: '#3B82F6', description: 'People', properties: [], relationships: [], count: 42 },
    ]);
    vi.mocked(monitoringApi.getMetricsHistory).mockResolvedValue([
      { timestamp: '2026-12-18T10:00:00Z', heap_alloc_mb: 32, sys_mem_mb: 64, memory_usage: 50, goroutines: 18, num_gc: 4, uptime_seconds: 100, num_cpu: 4 },
    ]);
    vi.mocked(monitoringApi.getServices).mockResolvedValue([
      { id: 'svc-api', name: 'API', status: 'healthy', uptime: 100, responseTime: 0, version: 'live', lastCheck: '2026-12-18T10:00:00Z' },
    ]);
    vi.mocked(securityApi.listIncidents).mockResolvedValue([
      { id: 'inc-1', title: 'Brute force attempt', type: 'brute_force', severity: 'critical', status: 'open', timestamp: '2026-12-18T10:00:00Z', sourceIp: '10.0.0.8', affectedAssets: ['auth'], description: 'desc', tlp: 'RED' },
    ]);
    vi.mocked(useLiveAlerts).mockReturnValue({ alerts: [], status: 'live', error: false, loading: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders live telemetry stats, services, and incidents without hardcoded stubs', async () => {
    mount();
    expect(await screen.findByText('5/6')).toBeInTheDocument();
    expect(await screen.findByText('Brute force attempt')).toBeInTheDocument();
    expect(await screen.findByText('API')).toBeInTheDocument();
    expect(screen.queryByText(/PostgreSQL Core/i)).not.toBeInTheDocument();
  });

  it('surfaces errors through DataBoundary when monitoring requests reject', async () => {
    vi.mocked(monitoringApi.getServices).mockRejectedValue(new Error('backend unreachable'));
    mount();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
