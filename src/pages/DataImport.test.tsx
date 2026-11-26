import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DataImport } from './DataImport';
import { importApi, type BackgroundJob } from '../api/import';
import { useLocaleStore } from '../store/localeStore';

vi.mock('../hooks/useT', () => ({ useT: () => (key: string) => key }));
vi.mock('../api/import', async importOriginal => ({
  ...await importOriginal<typeof import('../api/import')>(),
  importApi: { profiles:vi.fn(),saveProfile:vi.fn(),deleteProfile:vi.fn(),inspect: vi.fn(), jobs: vi.fn(), preview: vi.fn(), submit: vi.fn(), export: vi.fn(), cancel: vi.fn(), download: vi.fn() },
}));
const saved: BackgroundJob = { id: 'saved', kind: 'import', status: 'completed_with_errors', progress: 2, total: 2, created_at: '2026-10-01T10:00:00Z', download_available: false, result: { created: 1, merged: 0, skipped: 0, relationships_created: 0, errors: ['row 2: target missing'] } };
const exported: BackgroundJob = { ...saved, id: 'exported', kind: 'export', status: 'completed', download_available: true, expires_at: '2026-10-08T10:00:00Z', result: undefined };
beforeEach(() => {
  vi.resetAllMocks();
  useLocaleStore.getState().setLocale('en');
  vi.mocked(importApi.jobs).mockResolvedValue([]);
  vi.mocked(importApi.profiles).mockResolvedValue([]);
  vi.mocked(importApi.preview).mockResolvedValue({ entities: [{ index: 0, type: 'person', classification: 'public', properties: { name: 'Alice' }, match: { entity_id: 'existing', label: 'Alice match' } }], relationships: [] });
});
afterEach(cleanup);
function view() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><DataImport /></QueryClientProvider>);
}
async function previewFile() {
  fireEvent.change(screen.getByTestId('data-import-file-input'), { target: { files: [new File(['type,classification,name\nperson,public,Alice'], 'entities.csv', { type: 'text/csv' })] } });
  await userEvent.click(screen.getByTestId('data-import-preview-btn'));
  await screen.findByRole('combobox');
}

describe('durable import and export UI', () => {
  it('maps arbitrary columns and invalidates preview when mapping changes', async () => {
    vi.mocked(importApi.inspect).mockResolvedValue({ columns: [{ index: 0, name: 'ФИО', target: 'name' }], sample_rows: [['Alisher']], total_rows: 1, sheets: [], sheet: '', errors: [] });
    view(); const file = new File(['ФИО\nAlisher'], 'people.csv', { type: 'text/csv' }); fireEvent.change(screen.getByTestId('data-import-file-input'), { target: { files: [file] } });
    await userEvent.click(screen.getByRole('button', { name: 'Map columns' })); await screen.findByLabelText('Target field: ФИО');
    await userEvent.type(screen.getByLabelText('Default entity type'), 'person'); await userEvent.selectOptions(screen.getByLabelText('Default classification'), 'public'); await userEvent.click(screen.getByTestId('data-import-preview-btn'));
    await waitFor(() => expect(importApi.preview).toHaveBeenCalledWith(file, { columns: ['name'], default_type: 'person', default_classification: 'public' }, ''));
    await screen.findByTestId('data-import-commit-btn'); await userEvent.clear(screen.getByLabelText('Target field: ФИО')); expect(screen.queryByTestId('data-import-commit-btn')).not.toBeInTheDocument(); expect(importApi.submit).not.toHaveBeenCalled();
  });
  it('restores history, partial results and available downloads after remount', async () => {
    vi.mocked(importApi.jobs).mockResolvedValue([saved, exported, { ...exported, id: 'expired', download_available: false, artifact_expired: true }]);
    const first = view();
    await screen.findByTestId('job-saved');
    first.unmount();
    view();
    const record = await screen.findByTestId('job-saved');
    expect(within(record).getByText('jobs.state.completed_with_errors')).toBeInTheDocument();
    await userEvent.click(within(record).getByRole('button', { name: 'jobs.viewResult' }));
    expect(screen.getByTestId('data-import-result')).toHaveTextContent('row 2: target missing');
    expect(within(screen.getByTestId('job-exported')).getByRole('button', { name: 'jobs.download' })).toBeEnabled();
    expect(within(screen.getByTestId('job-expired')).queryByRole('button', { name: 'jobs.download' })).not.toBeInTheDocument();
    expect(importApi.submit).not.toHaveBeenCalled();
  });
  it('requires an explicit merge choice and reuses the same key after a network failure', async () => {
    vi.mocked(importApi.submit).mockRejectedValueOnce(new Error('connection dropped')).mockResolvedValueOnce({ ...saved, id: 'new', status: 'queued', result: undefined, progress: 0 });
    view();
    await previewFile();
    expect(screen.getByRole('combobox')).toHaveValue('skip');
    await userEvent.selectOptions(screen.getByRole('combobox'), 'merge');
    await userEvent.click(screen.getByTestId('data-import-commit-btn'));
    await screen.findByText('dataImport.commitFailed');
    await userEvent.click(screen.getByTestId('data-import-commit-btn'));
    await waitFor(() => expect(importApi.submit).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(importApi.submit).mock.calls;
    expect(first[0].entities[0].action).toBe('merge');
    expect(first[1]).toBeTruthy();
    expect(second).toEqual(first);
    await waitFor(() => expect(screen.getByTestId('data-import-file-input')).toBeDisabled());
  });
  it('blocks another import when an active job is recovered from the server', async () => {
    vi.mocked(importApi.jobs).mockResolvedValue([{ ...saved, status: 'cancel_requested', result: undefined }]);
    view();
    await screen.findByText('jobs.state.cancel_requested');
    expect(screen.getByTestId('data-import-file-input')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'jobs.cancel' })).not.toBeInTheDocument();
  });
  it('shows history errors and permits retry instead of silently dropping the failure', async () => {
    vi.mocked(importApi.jobs).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([saved]);
    view();
    expect(await screen.findByRole('alert')).toHaveTextContent('jobs.historyFailed');
    await userEvent.click(screen.getByRole('button', { name: 'jobs.refresh' }));
    await screen.findByTestId('job-saved');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
