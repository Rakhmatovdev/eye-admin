import React, { useState } from 'react';
import { Search, Download, AlertCircle, CheckCircle, ShieldCheck } from 'lucide-react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { auditApi } from '../api/audit';
import { useT } from '../hooks/useT';
import { DataBoundary } from '../components/ui/DataBoundary';

export const AuditLogs: React.FC = () => {
  const t = useT();
  const logsQuery = useQuery({
    queryKey: ['audit', 'logs'],
    queryFn: () => auditApi.getLogs(),
  });
  const logs = logsQuery.data ?? [];
  const isLoading = logsQuery.isLoading;

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');

  const verifyMutation = useMutation({
    mutationFn: () => auditApi.verifyChain(500),
  });

  const filteredLogs = logs.filter(l => {
    if (actionFilter !== 'all' && l.action !== actionFilter) return false;
    if (resultFilter !== 'all' && l.result !== resultFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      l.userEmail.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.resource.toLowerCase().includes(q) ||
      l.ip.includes(search)
    );
  });

  const handleExportCSV = async () => {
    const csv = await auditApi.exportLogs();
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koz_audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)] flex items-center gap-2">
            {t('auditLogs.title')} <span className="text-xxs font-bold bg-blue-600/10 border border-blue-500/20 text-blue-400 px-2.5 py-0.5 rounded-full">{t('auditLogs.hashChainedBadge')}</span>
          </h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('auditLogs.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => verifyMutation.mutate()}
            disabled={verifyMutation.isPending}
            className="px-4 py-2.5 rounded-xl font-semibold text-sm bg-[var(--chrome-bg-900)] border border-[var(--chrome-border-800)] hover:border-blue-500/50 text-[var(--chrome-text-200)] flex items-center justify-center gap-2 disabled:opacity-50 transition-all"
          >
            <ShieldCheck size={16} className="text-blue-400" />
            <span>{verifyMutation.isPending ? t('auditLogs.verifying') : t('auditLogs.verifyChain')}</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="btn-primary px-4 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
          >
            <Download size={16} />
            <span>{t('auditLogs.exportLogs')}</span>
          </button>
        </div>
      </div>

      <DataBoundary mode="banner" queries={[logsQuery]} />

      {verifyMutation.isError && (
        <div role="alert" className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-[var(--accent-red-soft)] text-xs font-mono">
          {t('auditLogs.verifyError')}
        </div>
      )}

      {verifyMutation.data && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-xs font-mono flex flex-wrap items-center justify-between gap-3 ${
            verifyMutation.data.valid
              ? 'border-green-500/30 bg-green-500/10 text-green-400'
              : 'border-red-500/30 bg-red-500/10 text-[var(--accent-red-soft)]'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            {verifyMutation.data.valid ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
            <span>{verifyMutation.data.valid ? t('auditLogs.chainValid') : t('auditLogs.chainBroken')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[var(--chrome-text-300)]">
            <span>{t('auditLogs.checkedCount')} <strong>{verifyMutation.data.checked}</strong></span>
            {!verifyMutation.data.valid && verifyMutation.data.first_broken_id && (
              <span>{t('auditLogs.brokenAt')} <strong>#{verifyMutation.data.first_broken_id}</strong> ({verifyMutation.data.reason})</span>
            )}
            {verifyMutation.data.latest_hash && (
              <span className="truncate max-w-xs">HEAD: {verifyMutation.data.latest_hash.slice(0, 16)}…</span>
            )}
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[var(--chrome-text-500)]">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder={t('auditLogs.searchPlaceholder')}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--chrome-bg-900)] border border-[var(--chrome-border-800)] rounded-xl text-sm text-[var(--chrome-text-300)] placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-all"
          />
        </div>
        <select
          aria-label={t('auditLogs.filterActionAll')}
          value={actionFilter}
          onChange={e => setActionFilter(e.target.value)}
          className="px-3 py-2.5 bg-[var(--chrome-bg-900)] border border-[var(--chrome-border-800)] rounded-xl text-sm text-[var(--chrome-text-300)] focus:outline-none focus:border-blue-500"
        >
          <option value="all">{t('auditLogs.filterActionAll')}</option>
          <option value="create">create</option>
          <option value="update">update</option>
          <option value="delete">delete</option>
          <option value="login">login</option>
          <option value="logout">logout</option>
          <option value="read">read</option>
          <option value="execute">execute</option>
        </select>
        <select
          aria-label={t('auditLogs.filterResultAll')}
          value={resultFilter}
          onChange={e => setResultFilter(e.target.value)}
          className="px-3 py-2.5 bg-[var(--chrome-bg-900)] border border-[var(--chrome-border-800)] rounded-xl text-sm text-[var(--chrome-text-300)] focus:outline-none focus:border-blue-500"
        >
          <option value="all">{t('auditLogs.filterResultAll')}</option>
          <option value="success">success</option>
          <option value="failure">failure</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="glass rounded-2xl border border-[var(--chrome-border-800)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--chrome-border-800)] bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] text-[var(--chrome-text-400)] text-xs font-semibold uppercase tracking-wider">
                <th className="p-4">{t('auditLogs.table.timestamp')}</th>
                <th className="p-4">{t('auditLogs.table.identity')}</th>
                <th className="p-4">{t('auditLogs.table.capabilityAction')}</th>
                <th className="p-4">{t('auditLogs.table.resource')}</th>
                <th className="p-4">{t('auditLogs.table.ipAddress')}</th>
                <th className="p-4">{t('auditLogs.table.result')}</th>
                <th className="p-4">{t('auditLogs.table.cryptographicHash')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono text-xs">
              {isLoading && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-[var(--chrome-text-500)]">{t('auditLogs.loadingAuditTrail')}</td>
                </tr>
              )}
              {!isLoading && filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-[var(--chrome-text-500)]">{t('auditLogs.noEntriesMatch')}</td>
                </tr>
              )}
              {filteredLogs.map(log => (
                <tr key={log.id} className="table-row-hover">
                  <td className="p-4 text-[var(--chrome-text-500)]">{new Date(log.timestamp).toLocaleString()}</td>
                  <td className="p-4 font-semibold text-[var(--chrome-text-300)]">{log.userEmail}</td>
                  <td className="p-4 text-blue-400 font-semibold">{log.action}</td>
                  <td className="p-4 text-[var(--chrome-text-400)]">{log.resource}</td>
                  <td className="p-4 text-[var(--chrome-text-500)]">{log.ip}</td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1 font-bold ${
                      log.result === 'success' ? 'text-green-400' : 'text-[var(--accent-red-soft)]'
                    }`}>
                      {log.result === 'success' ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
                      {log.result}
                    </span>
                  </td>
                  <td className="p-4 text-[var(--chrome-text-600)] select-all" title={t('auditLogs.hashTooltip')}>{log.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
