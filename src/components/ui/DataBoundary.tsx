import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { apiErrorMessage } from '../../api/client';
import { useT } from '../../hooks/useT';

export interface QueryLike {
  isPending?: boolean;
  isLoading?: boolean;
  isError: boolean;
  isFetching?: boolean;
  error?: unknown;
  refetch: () => Promise<unknown> | unknown;
}

interface DataBoundaryProps {
  queries: QueryLike[];
  /**
   * "replace" (default) replaces children when a query fails or is loading.
   * "banner" renders an inline alert above children so healthy widgets stay visible.
   */
  mode?: 'replace' | 'banner';
  children?: React.ReactNode;
}

export const DataBoundary: React.FC<DataBoundaryProps> = ({
  queries,
  mode = 'replace',
  children,
}) => {
  const t = useT();
  const failed = queries.filter((q) => q.isError);
  const retrying = failed.some((q) => q.isFetching);
  const handleRetry = () => {
    void Promise.allSettled(failed.map((q) => Promise.resolve(q.refetch())));
  };

  if (failed.length > 0) {
    const detail = failed[0].error ? apiErrorMessage(failed[0].error, '') : '';
    const alert = (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-[var(--accent-red-soft)]"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold">{t('common.loadError')}</p>
            {detail && <p className="text-xs opacity-80 truncate">{detail}</p>}
          </div>
        </div>
        <button
          type="button"
          disabled={retrying}
          onClick={handleRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/25 disabled:opacity-40 transition-colors"
        >
          <RefreshCw size={13} className={retrying ? 'animate-spin' : ''} />
          {t('common.retry')}
        </button>
      </div>
    );

    if (mode === 'banner') {
      return (
        <>
          {alert}
          {children}
        </>
      );
    }
    return alert;
  }

  const loading = queries.some((q) => q.isPending ?? q.isLoading);
  if (mode === 'replace' && loading) {
    return (
      <div
        role="status"
        className="glass rounded-2xl border border-[var(--chrome-border-800)] p-8 text-center text-sm text-[var(--chrome-text-400)] animate-pulse"
      >
        {t('common.loading')}
      </div>
    );
  }

  return <>{children}</>;
};
