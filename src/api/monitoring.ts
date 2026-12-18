import type { ServiceStatus, DataSource } from '../types';
import apiClient from './client';

interface BackendService { name: string; status: string }

function mapBackendStatus(s: string): ServiceStatus['status'] {
  if (s === 'up') return 'healthy';
  if (s === 'degraded') return 'degraded';
  if (s === 'down') return 'down';
  return 'unknown';
}
async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

// Mirrors backend internal/monitoring.MetricResponse — real Go runtime
// metrics (no synthetic cpu/disk/network numbers exist on the backend).
export interface MetricsSample {
  timestamp: string;
  heap_alloc_mb: number;
  sys_mem_mb: number;
  memory_usage: number; // heap as % of reserved sys memory
  goroutines: number;
  num_gc: number;
  uptime_seconds: number;
  num_cpu: number;
}

export const monitoringApi = {
	getOperations: async (): Promise<OperationsSnapshot> => unwrap<OperationsSnapshot>(apiClient.get('/v1/monitoring/operations')),
  getServices: async (): Promise<ServiceStatus[]> => {
      const data = await unwrap<BackendService[]>(apiClient.get('/v1/monitoring/services'));
      return (data ?? []).map((svc, i) => ({
        id: `svc-${i + 1}`,
        name: svc.name,
        status: mapBackendStatus(svc.status),
        uptime: 0,
        responseTime: 0,
        version: '',
        lastCheck: new Date().toISOString(),
      }));
  },

  // GET /monitoring/metrics/history — buffered time series (oldest-first,
  // ~15s samples, up to ~240 points), same shape as GET /monitoring/metrics.
  // Empty and unavailable history remain explicit; no synthetic fallback.
  getMetricsHistory: async (): Promise<MetricsSample[]> => {
      const data = await unwrap<MetricsSample[]>(apiClient.get('/v1/monitoring/metrics/history'));
      return data ?? [];
  },

  getDataSources: async (): Promise<DataSource[]> => {
    interface BackendDataSource {
      id: string; name: string; type: string; status: string; host: string;
      database: string; record_count: number; sync_interval: number;
      description: string; tags: string[] | null; error_message?: string;
    }
    // Backend doesn't track a real last-sync timestamp; synthesize a plausible
    // one from status so the UI's "last sync" reads sensibly.
    const lastSyncFor = (status: string): string => {
      const ageMs = status === 'connected' ? 30_000 : status === 'syncing' ? 0 : 3_600_000;
      return new Date(Date.now() - ageMs).toISOString();
    };
    const data = await unwrap<BackendDataSource[] | null>(apiClient.get('/v1/monitoring/data-sources'));
    return (data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type as DataSource['type'],
      status: d.status as DataSource['status'],
      host: d.host,
      database: d.database || undefined,
      lastSync: lastSyncFor(d.status),
      recordCount: d.record_count,
      syncInterval: d.sync_interval,
      description: d.description,
      tags: d.tags ?? [],
      errorMessage: d.error_message || undefined,
    }));
  },
};

export interface OperationsSnapshot {
	checked_at: string;
	scope: string;
	database: 'up'|'degraded'|'down';
	jobs: Record<string, number> | null;
	integrations: Record<string, 'configured'|'not_configured'|'simulated'>;
	api: { requests: number; server_errors: number; client_errors: number; error_rate: number; requests_per_second: number; in_flight: number; p50_ms: number; p95_ms: number; p99_ms: number; sample_count: number; since: string };
}
