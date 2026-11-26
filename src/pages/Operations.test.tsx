import {describe,it,expect,vi,beforeEach,afterEach}from'vitest';
import {render,screen,cleanup,waitFor}from'@testing-library/react';
import userEvent from'@testing-library/user-event';
import {QueryClient,QueryClientProvider}from'@tanstack/react-query';
import {Operations}from'./Operations';
import {operationsApi}from'../api/operations';
import {useLocaleStore}from'../store/localeStore';
vi.mock('../api/operations',()=>({operationsApi:{settings:vi.fn(),jobs:vi.fn(),sources:vi.fn(),slo:vi.fn(),traces:vi.fn(),save:vi.fn(),backup:vi.fn(),verify:vi.fn(),download:vi.fn(),evaluate:vi.fn(),readiness:vi.fn(),lastEvaluation:vi.fn()}}));
beforeEach(()=>{useLocaleStore.getState().setLocale('en');vi.mocked(operationsApi.slo).mockResolvedValue({window_minutes:15,requests:0,p95_ms:0,error_percent:0,target_p95_ms:750,target_error_percent:1,state:'no_data',dropped_traces:0});vi.mocked(operationsApi.settings).mockResolvedValue({interval_hours:0,retention_days:14,key_configured:false});vi.mocked(operationsApi.jobs).mockResolvedValue([]);vi.mocked(operationsApi.lastEvaluation).mockResolvedValue(null);});
afterEach(()=>{cleanup();vi.clearAllMocks();});
function mount(){render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}})}><Operations/></QueryClientProvider>);}
describe('Operations center',()=>{
 it('keeps backup creation disabled when encryption key is missing',async()=>{const user=userEvent.setup();mount();await user.click(screen.getByRole('button',{name:'Backup and recovery'}));await screen.findByText(/BACKUP_KEY missing/);expect(screen.getByRole('button',{name:'Create backup'})).toBeDisabled();expect(operationsApi.backup).not.toHaveBeenCalled();});
 it('requires an explicit verification action for a completed archive',async()=>{vi.mocked(operationsApi.jobs).mockResolvedValue([{id:'backup',kind:'backup',status:'completed',created_at:'2026-10-12T00:00:00Z',size:100,documents:3,collections:2}]);vi.mocked(operationsApi.verify).mockResolvedValue({id:'verification',kind:'verify',status:'queued',created_at:'2026-10-12T00:00:00Z',size:0,documents:0,collections:0});const user=userEvent.setup();mount();await user.click(screen.getByRole('button',{name:'Backup and recovery'}));await user.click(await screen.findByRole('button',{name:'Verify recovery'}));await waitFor(()=>expect(operationsApi.verify).toHaveBeenCalledWith('backup'));});
 it('does not silently treat a disabled provider as a successful model evaluation',async()=>{vi.mocked(operationsApi.evaluate).mockResolvedValue({at:'2026-10-12T00:00:00Z',mode:'provider',passed:false,results:[{name:'provider available',passed:false,detail:'Configure a live provider'}]});const user=userEvent.setup();mount();await user.click(screen.getByRole('button',{name:'AI evaluation'}));await user.click(screen.getByRole('button',{name:'Evaluate AI provider'}));expect(await screen.findByText('FAIL · provider')).toBeInTheDocument();expect(screen.getByText('Configure a live provider')).toBeInTheDocument();});
});
