import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Ontology } from './Ontology';
import { entitiesApi } from '../api/entities';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../api/entities', () => ({
  entitiesApi: {
    getEntityTypes: vi.fn(),
    createEntityType: vi.fn(),
  },
}));

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <Ontology />
    </QueryClientProvider>
  );
}

describe('Ontology page', () => {
  beforeEach(() => {
    useLocaleStore.getState().setLocale('en');
    vi.mocked(entitiesApi.getEntityTypes).mockResolvedValue([
      {
        id: 'et-person',
        name: 'Person',
        icon: '👤',
        color: '#3B82F6',
        description: 'Live person records',
        count: 9,
        properties: [{ name: 'full_name', type: 'string', required: true, description: 'Name' }],
        relationships: [],
      },
    ]);
    vi.mocked(entitiesApi.createEntityType).mockResolvedValue({
      id: 'et-vessel',
      name: 'Vessel',
      icon: '🔹',
      color: '#3B82F6',
      description: 'Maritime vessel',
      count: 0,
      properties: [],
      relationships: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('displays entity types and persists new entity types via API', async () => {
    const user = userEvent.setup();
    mount();

    expect((await screen.findAllByText('Live person records')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /New Entity Class|Add Entity/i }));

    const textboxes = screen.getAllByRole('textbox');
    await user.type(textboxes[0], 'Vessel');
    if (textboxes[1]) await user.type(textboxes[1], 'Maritime vessel');

    const submit = screen.getByRole('button', { name: /Create|Save/i });
    await user.click(submit);

    await waitFor(() =>
      expect(entitiesApi.createEntityType).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Vessel' })
      )
    );
  });
});
