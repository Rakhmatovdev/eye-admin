import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Integrations} from './Integrations';
import {integrationsApi} from '../api/integrations';
import {useLocaleStore} from '../store/localeStore';
vi.mock('../api/integrations',()=>({integrationsApi:{list:vi.fn(),runs:vi.fn(),create:vi.fn(),enable:vi.fn(),rotate:vi.fn(),sync:vi.fn(),gateways:vi.fn(),previewGateway:vi.fn(),ingestGateway:vi.fn()}}));
beforeEach(()=>{useLocaleStore.getState().setLocale('en');vi.mocked(integrationsApi.list).mockResolvedValue(['one','two'].map(id=>({id,name:'Source '+id,kind:'webhook' as const,enabled:false,auth_configured:true,created_at:'2026-10-12T00:00:00Z',default_classification:'internal'})));vi.mocked(integrationsApi.runs).mockResolvedValue([]);});
afterEach(()=>{cleanup();vi.clearAllMocks();});
function mount(){render(<MemoryRouter><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}})}><Integrations/></QueryClientProvider></MemoryRouter>);}
describe('Integration history requests',()=>{
 it('does not fetch histories until their details are opened',async()=>{
  const user=userEvent.setup();mount();await screen.findByText('Source one');expect(integrationsApi.runs).not.toHaveBeenCalled();
  await user.click(screen.getAllByText('Sync history')[0]);
  await waitFor(()=>expect(integrationsApi.runs).toHaveBeenCalledWith('one'));expect(integrationsApi.runs).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('No sync attempts yet')).toBeInTheDocument();
 });
 it('fetches the second connector independently when requested',async()=>{
  const user=userEvent.setup();mount();await screen.findByText('Source two');await user.click(screen.getAllByText('Sync history')[1]);
  await waitFor(()=>expect(integrationsApi.runs).toHaveBeenCalledWith('two'));expect(integrationsApi.runs).toHaveBeenCalledTimes(1);
 });
 it('ingests national gateway records into ontology when requested',async()=>{
  vi.mocked(integrationsApi.ingestGateway).mockResolvedValue({gateway_id:'iiv_passport_yhx',agency:'IIV',created_entities:2,merged_entities:0,created_relationships:1,entity_ids:['e1','e2'],case_linked:false});
  const user=userEvent.setup();mount();await screen.findByText('Source one');
  await user.click(screen.getByText('Bazaga Import (Ingest)'));
  await waitFor(()=>expect(integrationsApi.ingestGateway).toHaveBeenCalledWith('iiv_passport_yhx','30101901234567',undefined));
  expect(await screen.findByText(/ETL Import yakunlandi/)).toBeInTheDocument();
 });
});
