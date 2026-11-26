import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import IntegrationSchedule from './IntegrationSchedule';
import {integrationsApi,type Connector} from '../api/integrations';
import {useLocaleStore} from '../store/localeStore';
vi.mock('../api/integrations',()=>({integrationsApi:{schedule:vi.fn()}}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
const connector:Connector={id:'api',name:'Source',kind:'api',enabled:false,auth_configured:false,created_at:'2026-10-12T00:00:00Z',default_classification:'internal',interval_minutes:0,last_sync_error:'Import failed; review before resuming'};
function mount(){useLocaleStore.getState().setLocale('en');return render(<QueryClientProvider client={new QueryClient({defaultOptions:{mutations:{retry:false}}})}><IntegrationSchedule connector={connector}/></QueryClientProvider>);}
describe('Integration schedule',()=>{
 it('persists an explicit interval without enabling a disabled connector',async()=>{
  vi.mocked(integrationsApi.schedule).mockResolvedValue({...connector,interval_minutes:15});const user=userEvent.setup();mount();
  expect(screen.getByRole('button',{name:'Save schedule'})).toBeDisabled();
  await user.selectOptions(screen.getByRole('combobox'),'15');await user.click(screen.getByRole('button',{name:'Save schedule'}));
  await waitFor(()=>expect(integrationsApi.schedule).toHaveBeenCalledWith('api',15));expect(screen.getByRole('alert')).toHaveTextContent('Import failed');
 });
 it('shows a save failure and preserves the selected interval for retry',async()=>{
  vi.mocked(integrationsApi.schedule).mockRejectedValue(new Error('Schedule unavailable'));const user=userEvent.setup();mount();
  await user.selectOptions(screen.getByRole('combobox'),'60');await user.click(screen.getByRole('button',{name:'Save schedule'}));
  await screen.findByText('Schedule unavailable');expect(screen.getByRole('combobox')).toHaveValue('60');
 });
});
