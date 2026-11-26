import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuditLogs } from './AuditLogs';
import { auditApi } from '../api/audit';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../api/audit', () => ({
  auditApi: {
    getLogs: vi.fn(),
    verifyChain: vi.fn(),
    exportLogs: vi.fn(),
  },
}));

describe('AuditLogs page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLocaleStore.getState().setLocale('en');
    vi.mocked(auditApi.getLogs).mockResolvedValue([
      {
        id: '1',
        timestamp: '2026-10-12T10:00:00Z',
        userId: 'u1',
        userName: 'Admin',
        userEmail: 'admin@platform.io',
        action: 'login',
        resource: '/api/v1/auth/login',
        details: 'LOGIN',
        ip: '127.0.0.1',
        userAgent: '—',
        result: 'success',
        hash: 'abc123def456',
      },
      {
        id: '2',
        timestamp: '2026-10-12T10:05:00Z',
        userId: 'u2',
        userName: 'Guest',
        userEmail: 'guest@platform.io',
        action: 'delete',
        resource: '/api/v1/cases/9',
        details: 'DELETE',
        ip: '10.0.0.9',
        userAgent: '—',
        result: 'failure',
        hash: '999888777666',
      },
    ]);
  });

  function mount() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <AuditLogs />
      </QueryClientProvider>
    );
  }

  it('filters audit entries by action and result and verifies the cryptographic chain', async () => {
    const user = userEvent.setup();
    vi.mocked(auditApi.verifyChain).mockResolvedValue({
      valid: true,
      checked: 2,
      latest_hash: '99988877766655554444',
      verified_at: '2026-10-12T10:06:00Z',
    });

    mount();
    expect(await screen.findByText('admin@platform.io')).toBeInTheDocument();
    expect(screen.getByText('guest@platform.io')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('All results'), 'failure');
    expect(screen.queryByText('admin@platform.io')).not.toBeInTheDocument();
    expect(screen.getByText('guest@platform.io')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Verify Hash Chain/i }));
    await waitFor(() => expect(auditApi.verifyChain).toHaveBeenCalledWith(500));
    expect(await screen.findByText(/Cryptographic hash chain verified/i)).toBeInTheDocument();
  });
});
