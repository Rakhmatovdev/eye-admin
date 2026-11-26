import apiClient from './client';

// Alert Center — alerts feed, alert rules (admin-only CRUD) and the entity
// watchlist. Backend shapes are used directly (snake_case), matching the
// pattern in sensors.ts / audit.ts. Failed reads propagate to the caller.

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface Alert {
  id: string;
  rule_id: string;
  rule_name: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  entity_id?: string;
  threat_id?: string;
  detection_id?: string;
  acknowledged: boolean;
  ack_by?: string;
  ack_at?: string;
  created_at: string;
}

export interface AlertsPage {
  items: Alert[];
  page: number;
  limit: number;
  total: number;
}

export interface AlertsListParams {
  acknowledged?: boolean;
  severity?: AlertSeverity | '';
  page?: number;
  limit?: number;
}

export type AlertRuleType = 'watchlist_detection' | 'threat_class' | 'risk_threshold' | 'audit_anomaly';

export interface AlertRuleParams {
  classes?: string[];
  min_score?: number;
  window_minutes?: number;
  threshold?: number;
}

export interface AlertRule {
  id: string;
  name: string;
  type: AlertRuleType;
  enabled: boolean;
  severity: AlertSeverity;
  params: AlertRuleParams;
  created_at: string;
}

export type AlertRuleInput = Pick<AlertRule, 'name' | 'type' | 'enabled' | 'severity' | 'params'>;

export interface WatchlistEntry {
  id: string;
  entity_id: string;
  entity_label: string;
  note: string;
  created_by: string;
  created_at: string;
}

export interface WatchlistInput {
  entity_id: string;
  note?: string;
}

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

export const alertsApi = {
  list: async (params: AlertsListParams = {}): Promise<AlertsPage> => {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    };
    if (params.severity) query.severity = params.severity;
    if (params.acknowledged !== undefined) query.acknowledged = String(params.acknowledged);
    const res = await apiClient.get('/v1/alerts', { params: query });
    const body = res.data as { data: Alert[]; meta?: { page: number; limit: number; total: number } };
    const items = body.data ?? [];
    const meta = body.meta ?? { page: query.page as number, limit: query.limit as number, total: items.length };
    return { items, page: meta.page, limit: meta.limit, total: meta.total };
  },

  ack: async (id: string): Promise<Alert> => unwrap<Alert>(apiClient.patch(`/v1/alerts/${id}/ack`)),

  rules: {
    list: async (): Promise<AlertRule[]> => {
      return (await unwrap<AlertRule[] | null>(apiClient.get('/v1/alerts/rules'))) ?? [];
    },
    create: async (input: AlertRuleInput): Promise<AlertRule> =>
      unwrap<AlertRule>(apiClient.post('/v1/alerts/rules', input)),
    update: async (id: string, input: AlertRuleInput): Promise<AlertRule> =>
      unwrap<AlertRule>(apiClient.put(`/v1/alerts/rules/${id}`, input)),
    remove: async (id: string): Promise<void> => {
      await apiClient.delete(`/v1/alerts/rules/${id}`);
    },
  },
};

export const watchlistApi = {
  list: async (): Promise<WatchlistEntry[]> => {
    return (await unwrap<WatchlistEntry[] | null>(apiClient.get('/v1/watchlist'))) ?? [];
  },
  add: async (input: WatchlistInput): Promise<WatchlistEntry> =>
    unwrap<WatchlistEntry>(apiClient.post('/v1/watchlist', input)),
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/v1/watchlist/${id}`);
  },
};
