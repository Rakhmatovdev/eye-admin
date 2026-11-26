import type { User, ClearanceLevel } from '../types';
import apiClient from './client';

interface BackendUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  clearance_level: number;
  status: string;
  department: string;
  last_login?: string | null;
  created_at: string;
}

const VALID_ROLES = ['admin', 'analyst', 'viewer', 'operator', 'auditor'];

function levelToClearance(level: number): ClearanceLevel {
  if (level >= 5) return 'TOP_SECRET';
  if (level >= 3) return 'SECRET';
  if (level >= 2) return 'CONFIDENTIAL';
  return 'UNCLASSIFIED';
}

function clearanceToLevel(clearance?: ClearanceLevel): number {
  switch (clearance) {
    case 'TOP_SECRET': return 5;
    case 'SECRET': return 3;
    case 'CONFIDENTIAL': return 2;
    default: return 1;
  }
}

function mapUser(user: BackendUser): User {
  return {
    id: user.id,
    name: `${user.first_name} ${user.last_name}`.trim() || user.email,
    email: user.email,
    role: (VALID_ROLES.includes(user.role) ? user.role : 'viewer') as User['role'],
    status: (user.status as User['status']) ?? 'active',
    clearance: levelToClearance(user.clearance_level),
    lastLogin: user.last_login ?? user.created_at,
    lastIp: '—',
    createdAt: user.created_at,
    department: user.department || 'General',
    mfaEnabled: false,
    sessionCount: 0,
  };
}

function splitName(name?: string): { first: string; last: string } {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? '', last: parts.slice(1).join(' ') };
}

async function unwrap<T>(request: Promise<{ data: { data: T } }>): Promise<T> {
  return (await request).data.data;
}

export type CreateUserInput = Partial<User> & { password: string };

export const usersApi = {
  getUsers: async (params?: { search?: string; status?: string; role?: string }): Promise<User[]> => {
    const query: Record<string, string> = {};
    if (params?.search) query.search = params.search;
    if (params?.status && params.status !== 'all') query.status = params.status;
    if (params?.role && params.role !== 'all') query.role = params.role;
    const data = await unwrap<BackendUser[]>(apiClient.get('/v1/users', { params: query }));
    return (data ?? []).map(mapUser);
  },

  getUser: async (id: string): Promise<User> =>
    mapUser(await unwrap<BackendUser>(apiClient.get(`/v1/users/${encodeURIComponent(id)}`))),

  createUser: async (data: CreateUserInput): Promise<User> => {
    const { first, last } = splitName(data.name);
    const payload = {
      email: data.email?.trim(),
      password: data.password,
      first_name: first,
      last_name: last,
      role: data.role,
      clearance_level: clearanceToLevel(data.clearance),
      department: data.department?.trim() || 'General',
    };
    return mapUser(await unwrap<BackendUser>(apiClient.post('/v1/users', payload)));
  },

  updateUser: async (id: string, data: Partial<User>): Promise<User> => {
    const payload: Record<string, unknown> = {};
    if (data.name !== undefined) {
      const { first, last } = splitName(data.name);
      payload.first_name = first;
      payload.last_name = last;
    }
    if (data.role !== undefined) payload.role = data.role;
    if (data.clearance !== undefined) payload.clearance_level = clearanceToLevel(data.clearance);
    if (data.department !== undefined) payload.department = data.department;
    return mapUser(await unwrap<BackendUser>(apiClient.patch(`/v1/users/${encodeURIComponent(id)}`, payload)));
  },

  deleteUser: async (id: string): Promise<void> => {
    await apiClient.delete(`/v1/users/${encodeURIComponent(id)}`);
  },

  suspendUser: async (id: string): Promise<User> => {
    await apiClient.post(`/v1/users/${encodeURIComponent(id)}/suspend`);
    return usersApi.getUser(id);
  },

  activateUser: async (id: string): Promise<User> => {
    await apiClient.post(`/v1/users/${encodeURIComponent(id)}/activate`);
    return usersApi.getUser(id);
  },
};
