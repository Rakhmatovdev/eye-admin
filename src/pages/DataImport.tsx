import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Upload, FileUp, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  importApi,
  type ImportAction,
  type ImportPreviewResult,
  type ImportCommitRequest,
  type BackgroundJob,
  isActiveJob,
} from '../api/import';
import { useT } from '../hooks/useT';
import { useAuthStore } from '../store/authStore';
import { JobHistory } from '../components/jobs/JobHistory';
import ImportMappingPanel from '../components/ImportMappingPanel';
import { useImportCopy } from '../components/importCopy';
import type { ImportInspection, ImportMapping } from '../api/import';

function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error?.message || err.message || fallback;
  }
  return fallback;
}

function rowLabel(props: Record<string, unknown>): string {
  const label = props['label'];
  if (typeof label === 'string' && label) return label;
  const name = props['name'];
  if (typeof name === 'string' && name) return name;
  return '—';
}

export const DataImport: React.FC = () => {
  const t = useT();
  const copy = useImportCopy();
  const [inspection, setInspection] = useState<ImportInspection | null>(null);
  const [mapping, setMapping] = useState<ImportMapping>();
  const qc = useQueryClient();
  const userID = useAuthStore(s => s.user?.id);
  const importKey = useRef<{ payload: string; key: string } | null>(null);
  const exportKey = useRef<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [actions, setActions] = useState<Record<number, ImportAction>>({});
  const [job, setJob] = useState<BackgroundJob | null>(null);
  const [exportJob, setExportJob] = useState<BackgroundJob | null>(null);
  const result = job?.result ?? null;
  const history = useQuery({
    queryKey: ['background-jobs', userID], queryFn: importApi.jobs,
    refetchInterval: query => query.state.data?.some(isActiveJob) || isActiveJob(job) || isActiveJob(exportJob) ? 1500 : false,
  });
  const refreshJobs = () => qc.invalidateQueries({ queryKey: ['background-jobs', userID] });
  const importBusy = isActiveJob(job) || (history.data?.some(j => j.kind === 'import' && isActiveJob(j)) ?? false);

  useEffect(() => {
    if (!history.data) return;
    setJob(old => history.data.find(j => j.id === old?.id) ?? old);
    setExportJob(old => history.data.find(j => j.id === old?.id) ?? old);
  }, [history.data]);

  const previewM = useMutation({
    mutationFn: (f: File) => importApi.preview(f, mapping, inspection?.sheet),
    onSuccess: (res) => {
      setPreview(res);
      setJob(null);
      importKey.current = null;
      const initial: Record<number, ImportAction> = {};
      for (const row of res.entities) initial[row.index] = row.match ? 'skip' : 'create';
      setActions(initial);
    },
  });
  const inspectM = useMutation({ mutationFn: (sheet: string) => importApi.inspect(file!, sheet), onSuccess: data => {
    setInspection(data); setMapping({ columns: data.columns.map(c => c.target), default_type: '', default_classification: '' });
    setPreview(null); setJob(null); importKey.current = null; previewM.reset();
  } });

  const commitM = useMutation({
    mutationFn: (req: ImportCommitRequest) => {
      const payload = JSON.stringify(req);
      if (importKey.current?.payload !== payload) importKey.current = { payload, key: crypto.randomUUID() };
      return importApi.submit(req, importKey.current.key);
    },
    onSuccess: (res) => { setJob(res); void refreshJobs(); },
  });
  const exportM = useMutation({ mutationFn: () => { exportKey.current ??= crypto.randomUUID(); return importApi.export(exportKey.current); }, onSuccess: res => { setExportJob(res); exportKey.current = null; void refreshJobs(); } });
  const cancelM = useMutation({ mutationFn: importApi.cancel, onSuccess: () => refreshJobs() });
  const downloadM = useMutation({ mutationFn: importApi.download, onSuccess: blob => {
    const href = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = href; a.download = 'entities.csv'; document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  } });

  const setRowAction = (index: number, action: ImportAction) => {
    setActions((prev) => ({ ...prev, [index]: action }));
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInspection(null); setMapping(undefined); inspectM.reset(); previewM.reset();
    setFile(e.target.files?.[0] ?? null);
    setPreview(null);
    setJob(null);
    importKey.current = null;
  };

  const runPreview = () => {
    if (file) previewM.mutate(file);
  };

  const runCommit = () => {
    if (!preview || job || importBusy || commitM.isPending) return;
    const req: ImportCommitRequest = {
      entities: preview.entities.map((row) => ({
        ...row,
        action: actions[row.index] ?? (row.match ? 'skip' : 'create'),
        match_entity_id: row.match?.entity_id,
      })),
      relationships: preview.relationships,
    };
    commitM.mutate(req);
  };

  const startOver = () => {
    setInspection(null); setMapping(undefined); inspectM.reset();
    setFile(null);
    setPreview(null);
    setActions({});
    setJob(null);
    importKey.current = null;
    commitM.reset();
    previewM.reset();
  };

  const counts = useMemo(() => {
    const values = Object.values(actions);
    return {
      create: values.filter((a) => a === 'create').length,
      merge: values.filter((a) => a === 'merge').length,
      skip: values.filter((a) => a === 'skip').length,
    };
  }, [actions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)] flex items-center gap-2">
          <Upload size={22} className="text-blue-400" /> {t('dataImport.title')}
        </h1>
        <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('dataImport.subtitle')}</p>
      </div>

      <div className="glass rounded-2xl border border-[var(--chrome-border-800)] p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--chrome-text-400)] uppercase mb-1.5">{t('dataImport.uploadLabel')}</label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--chrome-border-800)] text-sm font-semibold text-[var(--chrome-text-300)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_30%,transparent)] cursor-pointer">
              <FileUp size={16} />
              {t('dataImport.chooseFile')}
              <input data-testid="data-import-file-input" type="file" accept=".csv,.json,.xlsx" className="hidden" onChange={onFileChange} disabled={importBusy || commitM.isPending || previewM.isPending || inspectM.isPending} />
            </label>
            <span className="text-sm text-[var(--chrome-text-500)]">{file ? file.name : t('dataImport.noFileChosen')}</span>
            <div className="flex-1" />
            {file && !file.name.toLowerCase().endsWith('.json') && <button className="px-3 py-2 border rounded-xl text-sm" disabled={inspectM.isPending || previewM.isPending || importBusy || commitM.isPending} onClick={() => inspectM.mutate('')}>{copy.map}</button>}
            <button
              data-testid="data-import-preview-btn"
              onClick={runPreview}
              disabled={!file || previewM.isPending || inspectM.isPending || importBusy || commitM.isPending}
              className="btn-primary px-4 py-2.5 rounded-xl font-semibold text-sm text-white disabled:opacity-40"
            >
              {previewM.isPending ? t('dataImport.previewing') : t('dataImport.previewButton')}
            </button>
          </div>
          <p className="text-xs text-[var(--chrome-text-500)] mt-2">{t('dataImport.formatHelp')}</p>
          {inspectM.isError && <p role="alert" className="text-sm text-red-400">{apiErrorMessage(inspectM.error, copy.error)}</p>}
          {inspection && mapping && <ImportMappingPanel inspection={inspection} value={mapping} disabled={previewM.isPending || inspectM.isPending || importBusy || commitM.isPending} onSheet={sheet => { setPreview(null); setMapping(undefined); setInspection(null); inspectM.mutate(sheet); }} onChange={value => { setMapping(value); setPreview(null); setJob(null); importKey.current = null; previewM.reset(); }} />}
        </div>

        {previewM.isError && (
          <div className="text-xs text-[var(--accent-red-soft)] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
            {apiErrorMessage(previewM.error, t('dataImport.previewFailed'))}
          </div>
        )}
      </div>

      {preview && (
        <div className="space-y-4">
          {preview.errors && preview.errors.length > 0 && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-1">
              <p className="text-xs font-semibold text-amber-400 uppercase flex items-center gap-1.5"><AlertTriangle size={13} /> {t('dataImport.parseErrors')}</p>
              <ul className="text-xs text-[var(--chrome-text-400)] list-disc list-inside space-y-0.5">
                {preview.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-4 text-sm text-[var(--chrome-text-400)]">
            <span><strong className="text-[var(--chrome-text-200)]">{preview.entities.length}</strong> {t('dataImport.entitiesFound')}</span>
            {preview.relationships.length > 0 && (
              <span><strong className="text-[var(--chrome-text-200)]">{preview.relationships.length}</strong> {t('dataImport.relationshipsFound')}</span>
            )}
          </div>

          {preview.entities.length === 0 ? (
            <div className="glass rounded-2xl border border-[var(--chrome-border-800)] p-8 text-center text-sm text-[var(--chrome-text-600)]">
              {t('dataImport.noRows')}
            </div>
          ) : (
            <div className="glass rounded-2xl border border-[var(--chrome-border-800)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--chrome-border-800)] bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] text-[var(--chrome-text-400)] text-xs font-semibold uppercase tracking-wider">
                      <th className="p-4">{t('dataImport.table.row')}</th>
                      <th className="p-4">{t('dataImport.table.type')}</th>
                      <th className="p-4">{t('dataImport.table.label')}</th>
                      <th className="p-4">{t('dataImport.table.classification')}</th>
                      <th className="p-4">{t('dataImport.table.match')}</th>
                      <th className="p-4">{t('dataImport.table.action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {preview.entities.map((row) => (
                      <tr key={row.index} className="table-row-hover text-sm">
                        <td className="p-4 text-[var(--chrome-text-500)] text-xs font-mono">{row.index}</td>
                        <td className="p-4 text-[var(--chrome-text-300)]">{row.type}</td>
                        <td className="p-4 font-semibold text-[var(--chrome-text-200)]">{rowLabel(row.properties)}</td>
                        <td className="p-4 text-[var(--chrome-text-400)] text-xs uppercase">{row.classification}</td>
                        <td className="p-4 text-xs">
                          {row.match ? (
                            <span className="text-amber-400 font-medium">{row.match.label}</span>
                          ) : (
                            <span className="text-[var(--chrome-text-600)]">{t('dataImport.noMatch')}</span>
                          )}
                        </td>
                        <td className="p-4">
                          <select
                            value={actions[row.index] ?? (row.match ? 'skip' : 'create')}
                            disabled={importBusy || commitM.isPending || !!job}
                            onChange={(e) => setRowAction(row.index, e.target.value as ImportAction)}
                            className="inp !w-auto text-xs"
                          >
                            <option value="create">{t('dataImport.action.create')}</option>
                            <option value="merge" disabled={!row.match}>{t('dataImport.action.merge')}</option>
                            <option value="skip">{t('dataImport.action.skip')}</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {commitM.isError && (
            <div className="text-xs text-[var(--accent-red-soft)] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {apiErrorMessage(commitM.error, t('dataImport.commitFailed'))}
            </div>
          )}

          {preview.entities.length > 0 && !job && (
            <div className="flex justify-end">
              <button
                data-testid="data-import-commit-btn"
                onClick={runCommit}
                disabled={commitM.isPending || importBusy}
                className="btn-primary px-5 py-2.5 rounded-xl font-semibold text-sm text-white disabled:opacity-40"
              >
                {commitM.isPending
                  ? t('dataImport.committing')
                  : `${t('dataImport.commitButton')} (${counts.create + counts.merge}/${preview.entities.length})`}
              </button>
            </div>
          )}
          {job && ['canceled_partial','interrupted','failed'].includes(job.status) && <p role="alert" className="text-xs text-amber-400">{t('jobs.partial')}</p>}
          {job && !isActiveJob(job) && !result && <button onClick={startOver} className="text-sm text-blue-400 underline">{t('dataImport.startOver')}</button>}
        </div>
      )}

      {result && (
        <div data-testid="data-import-result" className={`glass rounded-2xl border ${job?.status === 'completed' ? 'border-green-500/20' : 'border-amber-500/30'} p-6 space-y-3`}>
          <p className="text-sm font-bold text-[var(--chrome-text-200)] flex items-center gap-2">{job?.status === 'completed' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} {t('jobs.viewResult')}: {job && t(`jobs.state.${job.status}`)}</p>
          {job && ['canceled_partial', 'interrupted', 'failed'].includes(job.status) && <p role="alert" className="text-xs text-amber-400">{t('jobs.partial')}</p>}
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--chrome-text-300)]">
            <span>{result.created} {t('dataImport.resultCreated')}</span>
            <span>{result.merged} {t('dataImport.resultMerged')}</span>
            <span>{result.skipped} {t('dataImport.resultSkipped')}</span>
            <span>{result.relationships_created} {t('dataImport.resultRelationships')}</span>
          </div>
          {result.errors && result.errors.length > 0 && (
            <div className="pt-2 border-t border-[var(--chrome-border-800)]">
              <p className="text-xs font-semibold text-amber-400 uppercase mb-1">{t('dataImport.resultErrors')}</p>
              <ul className="text-xs text-[var(--chrome-text-400)] list-disc list-inside space-y-0.5">
                {result.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}
          <div className="pt-2">
            <button onClick={startOver} className="flex items-center gap-2 px-4 py-2 border border-[var(--chrome-border-800)] rounded-xl text-sm font-semibold text-[var(--chrome-text-400)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_30%,transparent)]">
              <RotateCcw size={14} /> {t('dataImport.startOver')}
            </button>
          </div>
        </div>
      )}
      <div className="glass rounded-2xl border border-[var(--chrome-border-800)] p-4 flex flex-wrap items-center gap-3">
        <button data-testid="data-export-create-btn" disabled={exportM.isPending || isActiveJob(exportJob) || history.data?.some(j => j.kind === 'export' && isActiveJob(j))} onClick={() => exportM.mutate()} className="btn-primary px-4 py-2 rounded-xl text-sm text-white disabled:opacity-40">{t('jobs.createExport')}</button>
        {[exportM.error, cancelM.error, downloadM.error].filter(Boolean).map((error, i) => <p key={i} role="alert" className="text-sm text-red-400">{apiErrorMessage(error, t('jobs.actionFailed'))}</p>)}
      </div>
      {history.isError && <div role="alert" className="text-sm text-amber-400">{t('jobs.historyFailed')} <button className="underline" onClick={() => history.refetch()}>{t('jobs.refresh')}</button></div>}
      {history.isLoading ? <p className="text-sm text-[var(--chrome-text-400)]">{t('common.loading')}</p> : <JobHistory jobs={history.data ?? []} pending={cancelM.isPending || downloadM.isPending} onCancel={id => cancelM.mutate(id)} onDownload={id => downloadM.mutate(id)} onSelect={setJob} />}
    </div>
  );
};
