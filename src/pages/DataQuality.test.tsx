import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DataQuality } from './DataQuality';
import { qualityApi, type QualityOverview } from '../api/quality';

vi.mock('../api/quality', () => ({ qualityApi: { entity:vi.fn(async(id:string)=>({id,type:'person',classification:'internal',source_id:'source',updated_at:'2026-10-12T00:00:00Z',properties:{name:'Alice',phone:id==='e1'?'111':'222'}})),getOverview: vi.fn(), getMergeHistory: vi.fn().mockResolvedValue([]), merge: vi.fn().mockResolvedValue({ merge_id: 'm1' }), undoMerge: vi.fn().mockResolvedValue(undefined) } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const overview: QualityOverview = {
  checked_at: '2026-09-30T00:00:00Z', stale_after_days: 90,
  total_entities: 400, missing_identity: 3, missing_source: 4,
  missing_classification: 5, stale_entities: 6, orphan_relationships: 7,
  unsourced_relationships: 8, unhashed_attachments: 9,
  duplicate_groups_truncated: true,
  duplicate_groups: [{ type: 'person', key: 'alice', count: 150, entity_ids: ['e1', 'e2'] }],
};
function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><DataQuality /></QueryClientProvider>);
}
describe('DataQuality', () => {
  it('shows full duplicate count independently of sampled IDs and discloses truncation', async () => {
    vi.mocked(qualityApi.getOverview).mockResolvedValue(overview);
    view();
    expect(await screen.findByText(/150 records/)).toBeInTheDocument();
    expect(screen.getByText(/More than 100 groups found/)).toBeInTheDocument();
    expect(screen.getByText('Relationships with missing endpoints')).toBeInTheDocument();
    expect(screen.getByText('Attachments without a valid SHA-256')).toBeInTheDocument();
    expect(screen.getByText(/Hash presence does not verify file integrity/)).toBeInTheDocument();
  });
  it('does not display a clean scan when the request fails', async () => {
    vi.mocked(qualityApi.getOverview).mockRejectedValue(new Error('Unavailable'));
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.queryByText(/No duplicate groups found/)).not.toBeInTheDocument();
  });
  it('renders an empty successful scan without truncation warning', async () => {
    vi.mocked(qualityApi.getOverview).mockResolvedValue({ ...overview, duplicate_groups: [], duplicate_groups_truncated: false });
    view();
    expect(await screen.findByText(/No duplicate groups found/)).toBeInTheDocument();
    expect(screen.queryByText(/More than 100 groups found/)).not.toBeInTheDocument();
  });
  it('requires survivor, loser, reason and confirmation before committing a merge', async () => {
    vi.mocked(qualityApi.getOverview).mockResolvedValue(overview);
    vi.mocked(qualityApi.merge).mockClear();
    HTMLDialogElement.prototype.showModal=vi.fn(function(this:HTMLDialogElement){this.setAttribute('open','');});HTMLDialogElement.prototype.close=vi.fn(function(this:HTMLDialogElement){this.removeAttribute('open');});
    const user = userEvent.setup();
    view();
    await user.click(await screen.findByRole('button', { name: 'Review & merge sample' }));
    await screen.findByText('phone');
    expect(screen.getByRole('button',{name:'Confirm merge'})).toBeDisabled();
    await user.type(screen.getByRole('textbox',{name:'Reason'}),'verified duplicate');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button',{name:'Confirm merge'}));
    await waitFor(() => expect(qualityApi.merge).toHaveBeenCalledWith('e1', 'e2', 'verified duplicate','2026-10-12T00:00:00Z','2026-10-12T00:00:00Z'));
  });
});
