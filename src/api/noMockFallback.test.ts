import { beforeEach, expect, it, vi } from 'vitest';
import apiClient from './client';
import { pentestApi } from './pentest';
import { patternsApi } from './patterns';
import { rolesApi } from './roles';
import { auditApi } from './audit';
import { agentsApi } from './agents';

vi.mock('./client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  apiErrorMessage: (e: unknown, f = 'Request failed') => (e instanceof Error ? e.message : f),
}));

beforeEach(() => vi.resetAllMocks());

it('pentestApi propagates errors instead of returning fake grade A', async () => {
  vi.mocked(apiClient.get).mockRejectedValue(new Error('backend offline'));
  await expect(pentestApi.getWhiteHatAudit()).rejects.toThrow('backend offline');
  await expect(pentestApi.getDashboard()).rejects.toThrow('backend offline');
  await expect(pentestApi.listScans()).rejects.toThrow('backend offline');
  await expect(pentestApi.listFindings()).rejects.toThrow('backend offline');
});

it('patternsApi keeps empty results empty and rejects on failure', async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { data: { patterns: [] } } });
  await expect(patternsApi.list()).resolves.toEqual([]);
  vi.mocked(apiClient.get).mockRejectedValueOnce(new Error('503'));
  await expect(patternsApi.list()).rejects.toThrow('503');
});

it('rolesApi, auditApi, and agentsApi propagate failures cleanly', async () => {
  vi.mocked(apiClient.get).mockRejectedValue(new Error('network error'));
  await expect(rolesApi.getRoles()).rejects.toThrow('network error');
  await expect(auditApi.getLogs()).rejects.toThrow('network error');
  await expect(agentsApi.getAgents()).rejects.toThrow('network error');
});
