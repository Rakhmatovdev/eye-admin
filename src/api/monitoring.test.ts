import { beforeEach, expect, it, vi } from 'vitest';
import apiClient from './client';
import { monitoringApi } from './monitoring';
vi.mock('./client',()=>({default:{get:vi.fn()}}));
beforeEach(()=>vi.resetAllMocks());
it('does not replace unavailable services with healthy demo services',async()=>{vi.mocked(apiClient.get).mockRejectedValue(new Error('offline'));await expect(monitoringApi.getServices()).rejects.toThrow('offline');});
it('keeps an empty metrics history empty',async()=>{vi.mocked(apiClient.get).mockResolvedValue({data:{data:[]}});await expect(monitoringApi.getMetricsHistory()).resolves.toEqual([]);});
it('does not generate random metrics when history fails',async()=>{vi.mocked(apiClient.get).mockRejectedValue(new Error('offline'));await expect(monitoringApi.getMetricsHistory()).rejects.toThrow('offline');});
