import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DataSources } from './DataSources';
import { monitoringApi } from '../api/monitoring';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../api/monitoring', () => ({
  monitoringApi: {
    getDataSources: vi.fn(),
  },
}));

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/data-sources']}>
        <Routes>
          <Route path="/data-sources" element={<DataSources />} />
          <Route path="/integrations" element={<div>Integrations Destination</div>} />
          <Route path="/monitoring" element={<div>Monitoring Destination</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('DataSources page', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('en');
    vi.mocked(monitoringApi.getDataSources).mockResolvedValue([
      {
        id: 'ds-entities',
        name: 'Knowledge Graph Entities',
        type: 'mongodb',
        status: 'connected',
        host: 'mongodb://intelligence_db',
        database: 'intelligence_db.entities',
        lastSync: new Date().toISOString(),
        recordCount: 15,
        syncInterval: 30,
        description: 'Primary entities collection',
        tags: ['core'],
      },
    ]);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders live data sources, triggers real refetch on sync, and navigates to integrations', async () => {
    const user = userEvent.setup();
    mount();

    expect(await screen.findByText('Knowledge Graph Entities')).toBeInTheDocument();
    expect(screen.getByText('intelligence_db.entities')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Sync Now/i }));
    await waitFor(() => expect(monitoringApi.getDataSources).toHaveBeenCalledTimes(2));

    await user.click(screen.getByRole('button', { name: /Connect/i }));
    expect(await screen.findByText('Integrations Destination')).toBeInTheDocument();
  });

  it('shows DataBoundary error when data sources endpoint rejects', async () => {
    vi.mocked(monitoringApi.getDataSources).mockRejectedValue(new Error('503'));
    mount();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
