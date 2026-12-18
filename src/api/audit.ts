import type { AuditLog } from '../types';
import apiClient from './client';

// --- backend <-> UI mapping -------------------------------------------------

interface BackendAuditLog {
  id: number;
  user_id: string;
  action: string;
  resource: string;
  ip: string;
  result: string;
  hash: string;
  prev_hash: string;
  timestamp: string;
}

const ACTION_MAP: Record<string, AuditLog['action']> = {
  post: 'create',
  put: 'update',
  patch: 'update',
  delete: 'delete',
  get: 'read',
  login: 'login',
  logout: 'logout',
  export: 'export',
  import: 'import',
  configure: 'configure',
};

function mapAction(a: string): AuditLog['action'] {
  return ACTION_MAP[a.toLowerCase()] ?? 'execute';
}

// Backend only stores user_id (a UUID-ish string like "admin-uuid-0000-...");
// derive a readable display name/email since there's no join to the user record here.
function displayNameFromUserId(userId: string): string {
  const base = userId.split('-uuid')[0] || userId;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

function mapAuditLog(l: BackendAuditLog): AuditLog {
  const name = displayNameFromUserId(l.user_id);
  return {
    id: String(l.id),
    timestamp: l.timestamp,
    userId: l.user_id,
    userName: name,
    userEmail: `${name.toLowerCase()}@platform.io`,
    action: mapAction(l.action),
    resource: l.resource,
    details: `${l.action.toUpperCase()} ${l.resource}`,
    ip: l.ip,
    userAgent: '—',
    result: l.result === 'failure' ? 'failure' : 'success',
    hash: l.hash,
  };
}

export interface AuditChainVerification {
  valid: boolean;
  checked: number;
  first_broken_id?: number;
  reason?: string;
  latest_hash?: string;
  verified_at: string;
}

export const auditApi = {
  getLogs: async (params?: { search?: string; action?: string }): Promise<AuditLog[]> => {
    const query: Record<string, string> = {};
    if (params?.search) query.search = params.search;
    if (params?.action && params.action !== 'all') query.action = params.action;
    const data = await unwrap<BackendAuditLog[] | null>(apiClient.get('/v1/audit', { params: query }));
    return (data ?? []).map(mapAuditLog);
  },

  verifyChain: async (limit = 500): Promise<AuditChainVerification> => {
    return unwrap<AuditChainVerification>(apiClient.get('/v1/audit/verify', { params: { limit } }));
  },

  exportLogs: async (): Promise<string> => {
    const res = await apiClient.get<string>('/v1/audit/export', { responseType: 'text' });
    return res.data;
  },
};
