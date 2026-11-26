import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from './client';
import { usersApi } from './users';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const backendUser = {
  id: 'u1', email: 'ops@example.test', first_name: 'Ops', last_name: 'User',
  role: 'operator', clearance_level: 3, status: 'active', department: 'Ops',
  created_at: '2026-10-04T00:00:00Z',
};

describe('usersApi uses authoritative server results', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves a legitimate empty user list', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [] } });
    await expect(usersApi.getUsers()).resolves.toEqual([]);
  });

  it('surfaces list failures instead of substituting demo identities', async () => {
    const failure = new Error('network down');
    vi.mocked(apiClient.get).mockRejectedValue(failure);
    await expect(usersApi.getUsers()).rejects.toBe(failure);
  });

  it('sends the administrator-selected initial password and supported role', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { data: backendUser } });

    await usersApi.createUser({
      name: 'Ops User', email: 'ops@example.test', password: 'ChosenPass123!',
      role: 'operator', clearance: 'SECRET', department: 'Ops',
    });

    expect(apiClient.post).toHaveBeenCalledWith('/v1/users', expect.objectContaining({
      password: 'ChosenPass123!', role: 'operator', first_name: 'Ops', last_name: 'User',
    }));
  });

  it('does not report a failed deletion as success', async () => {
    const failure = new Error('delete failed');
    vi.mocked(apiClient.delete).mockRejectedValue(failure);
    await expect(usersApi.deleteUser('u/1')).rejects.toBe(failure);
    expect(apiClient.delete).toHaveBeenCalledWith('/v1/users/u%2F1');
  });
});
