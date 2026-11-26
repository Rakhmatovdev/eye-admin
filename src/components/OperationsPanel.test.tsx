import React from 'react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OperationsPanel from './OperationsPanel';
import { monitoringApi, type OperationsSnapshot } from '../api/monitoring';
import { useLocaleStore } from '../store/localeStore';
vi.mock('../api/monitoring',()=>({monitoringApi:{getOperations:vi.fn()}}));
beforeEach(()=>{vi.resetAllMocks();useLocaleStore.getState().setLocale('en');});
afterEach(cleanup);
function mount(){const qc=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});return render(<QueryClientProvider client={qc}><OperationsPanel/></QueryClientProvider>);}
const sample:OperationsSnapshot={checked_at:'2026-10-09T10:00:00Z',scope:'current_api_process',database:'up',jobs:{queued:3,running:1,failed:2},integrations:{SMTP:'not_configured'},api:{requests:100,server_errors:2,client_errors:3,error_rate:2,requests_per_second:4,in_flight:1,p50_ms:10,p95_ms:20,p99_ms:30,sample_count:100,since:'2026-10-09T09:00:00Z'}};
it('uses actual queue metrics and shows configuration separately',async()=>{vi.mocked(monitoringApi.getOperations).mockResolvedValue(sample);mount();await screen.findByText('100');expect(screen.getByText('SMTP: Not configured')).toBeInTheDocument();expect(within(screen.getByText('Queued jobs').parentElement!).getByText('3')).toBeInTheDocument();});
it('shows unknown job counts when the database is unavailable',async()=>{vi.mocked(monitoringApi.getOperations).mockResolvedValue({...sample,database:'down',jobs:null});mount();await screen.findByText('Down');expect(within(screen.getByText('Queued jobs').parentElement!).getByText('—')).toBeInTheDocument();});
it('reports a failed request without inventing healthy metrics',async()=>{vi.mocked(monitoringApi.getOperations).mockRejectedValue(new Error('Offline'));mount();await screen.findByRole('alert');expect(screen.queryByText('100')).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Retry'})).toBeInTheDocument();});
