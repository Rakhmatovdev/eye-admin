import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {importApi,type ImportInspection} from '../api/import';
import {useLocaleStore} from '../store/localeStore';
import ImportProfiles from './ImportProfiles';
vi.mock('../api/import',()=>({importApi:{profiles:vi.fn(),saveProfile:vi.fn(),deleteProfile:vi.fn()}}));
const mapping={columns:['name'],default_type:'person',default_classification:'public'};
const profile={id:'profile',name:'Registry',headers:['Full Name'],mapping,created_at:'2026-10-09'};
beforeEach(()=>{vi.resetAllMocks();useLocaleStore.getState().setLocale('en');vi.mocked(importApi.profiles).mockResolvedValue([profile]);});afterEach(cleanup);
function view(header:string){const apply=vi.fn();const qc=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});const inspection:ImportInspection={columns:[{index:0,name:header,target:'name'}],sample_rows:[],total_rows:1,sheets:[],sheet:'',errors:[]};render(<QueryClientProvider client={qc}><ImportProfiles inspection={inspection} mapping={mapping} onApply={apply} disabled={false}/></QueryClientProvider>);return apply;}
it('restores only mappings with the same ordered header schema',async()=>{const apply=view(' full name ');await userEvent.click(await screen.findByRole('button',{name:'Apply mapping'}));expect(apply).toHaveBeenCalledWith(mapping);});
it('blocks a mapping for another file schema',async()=>{const apply=view('Address');await userEvent.click(await screen.findByRole('button',{name:'Apply mapping'}));expect(screen.getByRole('alert')).toHaveTextContent('Column names differ');expect(apply).not.toHaveBeenCalled();});
it('saves the current mapping with headers and deletes by profile ID',async()=>{vi.mocked(importApi.saveProfile).mockResolvedValue(profile);vi.mocked(importApi.deleteProfile).mockResolvedValue();view('Full Name');await userEvent.type(screen.getByLabelText('Mapping name'),'Custom');await userEvent.click(screen.getByRole('button',{name:'Save mapping'}));await waitFor(()=>expect(importApi.saveProfile).toHaveBeenCalledWith({name:'Custom',headers:['Full Name'],mapping}));await userEvent.click(await screen.findByRole('button',{name:'Delete'}));await waitFor(()=>expect(importApi.deleteProfile).toHaveBeenCalledWith('profile',expect.anything()));});
