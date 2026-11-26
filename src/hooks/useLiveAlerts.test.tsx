import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useLiveAlerts } from './useLiveAlerts';
import { alertsApi, type Alert, type AlertsPage } from '../api/alerts';

vi.mock('../api/alerts', () => ({ alertsApi: { list: vi.fn() } }));
class Socket {
  static OPEN = 1;
  static current: Socket;
  readyState = 0;
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  onerror?: () => void;
  constructor() { Socket.current = this; }
  close() { this.readyState = 3; this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
  message(data: unknown) { this.onmessage?.({ data: JSON.stringify(data) }); }
}
const publicAlert: Alert = { id: 'public', rule_id: 'rule', rule_name: 'Public rule', severity: 'low', title: 'Public alert', message: 'Allowed', acknowledged: false, created_at: '2026-10-01T10:00:00Z' };
const page = (items: Alert[]): AlertsPage => ({ items, total: items.length, page: 1, limit: 5 });
function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return renderHook(() => useLiveAlerts(5), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal('WebSocket', Socket); vi.mocked(alertsApi.list).mockResolvedValue(page([publicAlert])); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('clearance-filtered live alert feed', () => {
  it('ignores payload frames and removes records absent from the refreshed authorized page', async () => {
    const { result } = view();
    await waitFor(() => expect(result.current.alerts).toEqual([publicAlert]));
    act(() => Socket.current.open());
    await waitFor(() => expect(alertsApi.list).toHaveBeenCalledTimes(2));
    act(() => Socket.current.message({ type: 'alert', data: { ...publicAlert, id: 'secret', title: 'Secret' } }));
    expect(result.current.alerts).toEqual([publicAlert]);
    vi.mocked(alertsApi.list).mockResolvedValue(page([]));
    act(() => Socket.current.message({ type: 'alerts_changed' }));
    await waitFor(() => expect(result.current.alerts).toEqual([]));
  });
  it('does not drop invalidation arriving during a request and clears cached content on failure', async () => {
    let resolve!: (value: AlertsPage) => void;
    vi.mocked(alertsApi.list).mockReturnValueOnce(new Promise(r => { resolve = r; })).mockResolvedValueOnce(page([]));
    const { result } = view();
    act(() => Socket.current.message({ type: 'alerts_changed' }));
    await act(async () => resolve(page([publicAlert])));
    await waitFor(() => expect(alertsApi.list).toHaveBeenCalledTimes(2));
    expect(result.current.alerts).toEqual([]);
    vi.mocked(alertsApi.list).mockRejectedValueOnce(new Error('permission denied'));
    act(() => Socket.current.message({ type: 'alerts_changed' }));
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.alerts).toEqual([]);
    expect(result.current.status).toBe('offline');
  });
});
