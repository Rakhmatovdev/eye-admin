import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RemoteAgents } from './RemoteAgents';
import { agentsApi } from '../api/agents';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../api/agents', () => ({
  agentsApi: {
    getAgents: vi.fn(),
    getCommands: vi.fn(),
    sendCommand: vi.fn(),
  },
}));

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <RemoteAgents />
    </QueryClientProvider>
  );
}

describe('RemoteAgents page', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('en');
    vi.mocked(agentsApi.getAgents).mockResolvedValue([
      {
        id: 'agt-01',
        name: 'border-collector-01',
        type: 'collector',
        status: 'online',
        version: 'v2.1.0',
        lastHeartbeat: new Date().toISOString(),
        location: '—',
        country: '—',
        ip: 'pubkey123456…',
        platform: 'Remote Agent',
        cpuUsage: 0,
        memUsage: 0,
        dataCollected: 0,
        tasksCompleted: 0,
        uptime: 100,
        lat: 0,
        lng: 0,
      },
    ]);
    vi.mocked(agentsApi.getCommands).mockResolvedValue([
      {
        id: 'cmd-1',
        agentId: 'agt-01',
        command: 'collect',
        status: 'completed',
        issuedAt: '2026-12-18T10:00:00Z',
        issuedBy: 'admin@platform.io',
      },
    ]);
    vi.mocked(agentsApi.sendCommand).mockResolvedValue({
      id: 'cmd-2',
      agentId: 'agt-01',
      command: 'restart',
      status: 'pending',
      issuedAt: '2026-12-18T10:05:00Z',
      issuedBy: 'admin@platform.io',
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('loads command history from backend and dispatches new commands', async () => {
    const user = userEvent.setup();
    mount();

    const agentCard = await screen.findByText('border-collector-01');
    expect(screen.queryByText(/CPU 22%/)).not.toBeInTheDocument();

    await user.click(agentCard);
    expect(await screen.findByText(/COLLECT — completed/)).toBeInTheDocument();

    const playBtn = screen.getAllByRole('button').find(b => b.querySelector('svg'))!;
    await user.click(playBtn);
    await waitFor(() => expect(agentsApi.sendCommand).toHaveBeenCalledWith('agt-01', 'restart'));
  });
});
