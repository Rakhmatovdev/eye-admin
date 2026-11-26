import { type BackgroundJob, isActiveJob } from '../../api/import';
import { useT } from '../../hooks/useT';

interface Props {
  jobs: BackgroundJob[]; pending: boolean;
  onCancel: (id: string) => void; onDownload: (id: string) => void; onSelect: (job: BackgroundJob) => void;
}
export function JobHistory({ jobs, pending, onCancel, onDownload, onSelect }: Props) {
  const t = useT();
  return <section className="glass rounded-2xl border border-[var(--chrome-border-800)] p-5 space-y-3" aria-label={t('jobs.history')}>
    <h2 className="font-semibold text-[var(--chrome-text-white)]">{t('jobs.history')}</h2>
    <p className="text-xs text-[var(--chrome-text-400)]">{t('jobs.retention')}</p>
    {jobs.length === 0 && <p className="text-sm text-[var(--chrome-text-400)]">{t('jobs.empty')}</p>}
    {jobs.map(job => <article key={job.id} className="border-t border-[var(--chrome-border-800)] pt-3 space-y-2" data-testid={`job-${job.id}`}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <strong className="text-[var(--chrome-text-200)]">{t(job.kind === 'import' ? 'jobs.import' : 'jobs.export')}</strong>
        <span className={['failed','interrupted','canceled_partial','completed_with_errors'].includes(job.status) ? 'text-amber-400' : 'text-blue-400'}>{t(`jobs.state.${job.status}`)}</span>
        <time className="text-xs text-[var(--chrome-text-500)]" dateTime={job.created_at}>{new Date(job.created_at).toLocaleString()}</time>
        <span className="text-xs text-[var(--chrome-text-400)]">{job.progress}{job.total > 0 ? ` / ${job.total}` : ''} {t('jobs.rows')}</span>
      </div>
      {isActiveJob(job) && job.total > 0 && <progress className="w-full h-1.5 accent-blue-500" value={job.progress} max={job.total} aria-label={t('jobs.progress')} />}
      {job.error && <p className="text-xs text-amber-400">{job.error}</p>}
      {job.truncated && <p className="text-xs text-amber-400">{t('jobs.truncated')}</p>}
      {job.artifact_expired && <p className="text-xs text-[var(--chrome-text-500)]">{t('jobs.expired')}</p>}
      {job.expires_at && job.download_available && <p className="text-xs text-[var(--chrome-text-400)]">{t('jobs.expires')} {new Date(job.expires_at).toLocaleString()}</p>}
      <div className="flex gap-4 text-xs">
        {job.kind === 'import' && job.result && <button onClick={() => onSelect(job)} className="text-blue-400 underline">{t('jobs.viewResult')}</button>}
        {job.status !== 'cancel_requested' && isActiveJob(job) && <button disabled={pending} onClick={() => onCancel(job.id)} className="text-amber-400 underline disabled:opacity-40">{t('jobs.cancel')}</button>}
        {job.download_available && <button data-testid="job-download" disabled={pending} onClick={() => onDownload(job.id)} className="text-blue-400 underline disabled:opacity-40">{t('jobs.download')}</button>}
      </div>
    </article>)}
  </section>;
}
