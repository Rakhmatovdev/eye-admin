import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertCenter } from './AlertCenter';
import { alertsApi, watchlistApi } from '../api/alerts';

vi.mock('../hooks/useT', () => ({ useT: () => (key: string) => key }));
vi.mock('../api/alerts', () => ({ alertsApi: { list: vi.fn(), ack: vi.fn(), rules: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() } }, watchlistApi: { list: vi.fn(), add: vi.fn(), remove: vi.fn() } }));
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(alertsApi.list).mockResolvedValue({ items: [], page: 1, limit: 20, total: 0 });
});
afterEach(cleanup);
function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><AlertCenter /></QueryClientProvider>);
}
describe('alert center read failures', () => {
  it('distinguishes an unavailable feed from an empty feed and retries', async () => {
    vi.mocked(alertsApi.list).mockRejectedValueOnce(new Error('offline'));
    view();
    await screen.findByRole('alert');
    expect(screen.queryByText('alertCenter.noAlerts')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'jobs.refresh' }));
    await screen.findByText('alertCenter.noAlerts');
  });
  it.each(['rules', 'watchlist'] as const)('shows an error for unavailable %s without fake records or an empty-success message', async tab => {
    vi.mocked(alertsApi.rules.list).mockRejectedValue(new Error('offline'));
    vi.mocked(watchlistApi.list).mockRejectedValue(new Error('offline'));
    view();
    await userEvent.click(screen.getByTestId(`alert-center-tab-${tab}`));
    await screen.findByRole('alert');
    expect(screen.queryByText(tab === 'rules' ? 'alertCenter.rules.noRules' : 'alertCenter.watchlist.noEntries')).not.toBeInTheDocument();
  });
});
