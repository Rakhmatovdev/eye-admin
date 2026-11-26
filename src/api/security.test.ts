import { beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from './client';
import { securityApi } from './security';

vi.mock('./client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

describe('securityApi uses authoritative server results', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves an empty incident list', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { data: [] } });
    await expect(securityApi.listIncidents()).resolves.toEqual([]);
  });

  it('surfaces read failures instead of substituting seeded incidents', async () => {
    const failure = new Error('offline');
    vi.mocked(apiClient.get).mockRejectedValue(failure);
    await expect(securityApi.listIncidents()).rejects.toBe(failure);
  });

  it('does not claim an incident was resolved when the request failed', async () => {
    const failure = new Error('write rejected');
    vi.mocked(apiClient.post).mockRejectedValue(failure);
    await expect(securityApi.resolveIncident('incident/1')).rejects.toBe(failure);
    expect(apiClient.post).toHaveBeenCalledWith('/v1/security/incidents/incident%2F1/resolve');
  });

  it('does not fabricate a blocklist entry after a failed create', async () => {
    const failure = new Error('conflict');
    vi.mocked(apiClient.post).mockRejectedValue(failure);
    await expect(securityApi.addToBlocklist('example.test', 'domain', 'test')).rejects.toBe(failure);
  });
});
