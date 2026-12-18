import type { Role, Permission } from '../types';
import apiClient from './client';

interface BackendPermission { id: string; resource: string; action: string; name: string }
interface BackendRole { id: string; name: string; description: string; permissions?: BackendPermission[]; created_at: string }

const ROLE_COLORS: Record<string, string> = {
  admin: '#EF4444', analyst: '#3B82F6', viewer: '#94A3B8', operator: '#10B981', auditor: '#F59E0B',
};

function mapBackendRole(r: BackendRole): Role {
  return {
    id: r.id,
    name: r.name,
    displayName: r.name.charAt(0).toUpperCase() + r.name.slice(1),
    description: r.description,
    permissions: (r.permissions ?? []).map(p => `${p.action}:${p.resource}`),
    userCount: 0,
    color: ROLE_COLORS[r.name] ?? '#64748B',
    createdAt: r.created_at,
  };
}
function mapBackendPermission(p: BackendPermission): Permission {
  return {
    id: p.id,
    key: `${p.action}:${p.resource}`,
    name: p.name,
    description: p.name,
    category: p.resource.charAt(0).toUpperCase() + p.resource.slice(1),
  };
}
async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

export const rolesApi = {
  getRoles: async (): Promise<Role[]> => {
    const data = await unwrap<BackendRole[] | null>(apiClient.get('/v1/roles'));
    return (data ?? []).map(mapBackendRole);
  },

  getRole: async (id: string): Promise<Role> => {
    const roles = await rolesApi.getRoles();
    const role = roles.find(r => r.id === id);
    if (!role) throw new Error('Role not found');
    return role;
  },

  getPermissions: async (): Promise<Permission[]> => {
    const data = await unwrap<BackendPermission[] | null>(apiClient.get('/v1/permissions'));
    return (data ?? []).map(mapBackendPermission);
  },

  createRole: async (data: Partial<Role>): Promise<Role> => {
    const created = await unwrap<BackendRole>(
      apiClient.post('/v1/roles', { name: data.name, description: data.description })
    );
    return { ...mapBackendRole(created), permissions: data.permissions || [] };
  },

  assignPermissions: async (roleId: string, permissionIds: string[]): Promise<void> => {
    await apiClient.post(`/v1/roles/${encodeURIComponent(roleId)}/permissions`, {
      permission_ids: permissionIds,
    });
  },

  updateRole: async (id: string, data: Partial<Role>): Promise<Role> => {
    const role = await rolesApi.getRole(id);
    return { ...role, ...data };
  },

  deleteRole: async (_id: string): Promise<void> => {
    throw new Error('Role deletion is not supported by the backend API');
  },

  togglePermission: async (roleId: string, permissionKey: string): Promise<Role> => {
    const [roles, perms] = await Promise.all([rolesApi.getRoles(), rolesApi.getPermissions()]);
    const role = roles.find(r => r.id === roleId);
    if (!role) throw new Error('Role not found');
    const nextKeys = role.permissions.includes(permissionKey)
      ? role.permissions.filter(p => p !== permissionKey)
      : [...role.permissions, permissionKey];
    const keyToId = new Map(perms.map(p => [p.key, p.id]));
    const permissionIds = nextKeys.map(k => keyToId.get(k)).filter((v): v is string => !!v);
    await rolesApi.assignPermissions(roleId, permissionIds);
    return { ...role, permissions: nextKeys };
  },

  evaluateABAC: async (req: ABACRequest): Promise<ABACDecision> => {
    const res = await apiClient.post<{ data: ABACDecision }>('/v1/security/abac/evaluate', req);
    return res.data.data;
  },
};

export interface ABACSubject {
  user_id?: string;
  roles?: string[];
  clearance_level: number;
  department?: string;
  is_admin?: boolean;
}

export interface ABACObject {
  id?: string;
  type: string;
  classification: string;
  department?: string;
  owner_id?: string;
}

export interface ABACContext {
  client_ip?: string;
  timestamp?: string;
  mfa_verified?: boolean;
  trusted_ip_net?: string;
}

export interface ABACRequest {
  subject?: ABACSubject;
  object: ABACObject;
  action: string;
  context?: ABACContext;
}

export interface ABACDecision {
  permitted: boolean;
  reason: string;
  mask_fields: string[];
  clearance_ok: boolean;
  masked_preview?: Record<string, unknown>;
}
