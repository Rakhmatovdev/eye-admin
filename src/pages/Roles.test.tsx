import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Roles } from './Roles';
import { rolesApi } from '../api/roles';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../api/roles', () => ({
  rolesApi: {
    getRoles: vi.fn(),
    getPermissions: vi.fn(),
    createRole: vi.fn(),
    togglePermission: vi.fn(),
    assignPermissions: vi.fn(),
    evaluateABAC: vi.fn(),
  },
}));

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <Roles />
    </QueryClientProvider>
  );
}

describe('Roles page', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('en');
    vi.mocked(rolesApi.getRoles).mockResolvedValue([
      {
        id: 'role-admin',
        name: 'admin',
        displayName: 'Administrator',
        description: 'Full control',
        permissions: ['entities:read'],
        userCount: 1,
        color: '#EF4444',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    vi.mocked(rolesApi.getPermissions).mockResolvedValue([
      { id: 'perm-1', key: 'entities:read', name: 'Read Entities', description: 'Read', category: 'entities' },
      { id: 'perm-2', key: 'entities:write', name: 'Write Entities', description: 'Write', category: 'entities' },
    ]);
    vi.mocked(rolesApi.assignPermissions).mockResolvedValue();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('loads roles and permissions and saves permission matrix via assignPermissions', async () => {
    const user = userEvent.setup();
    mount();

    expect(await screen.findByText('Administrator')).toBeInTheDocument();
    expect(await screen.findByText(/entities:read/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save/i }));
    await waitFor(() => expect(rolesApi.assignPermissions).toHaveBeenCalledWith('role-admin', ['perm-1']));
  });

  it('displays an error banner if role loading fails', async () => {
    vi.mocked(rolesApi.getRoles).mockRejectedValue(new Error('500'));
    mount();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
