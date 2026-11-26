import React, { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { Cpu, HardDrive, Network } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { monitoringApi } from '../api/monitoring';
import type { ServiceStatus } from '../types';
import { useT } from '../hooks/useT';
import OperationsPanel from '../components/OperationsPanel';

interface MetricNode {
  time: string;
  memoryUsage: number;
  goroutines: number;
  heapMb: number;
}

function statusDotClass(status: ServiceStatus['status']): string {
  if (status === 'healthy') return 'bg-green-500';
  if (status === 'degraded') return 'bg-amber-500';
  if (status === 'down') return 'bg-red-500';
  return 'bg-[var(--chrome-bg-500)]';
}

export const Monitoring: React.FC = () => {
  const t = useT();
  const { data: services = [], isError: servicesError } = useQuery({
    queryKey: ['monitoring', 'services'],
    queryFn: () => monitoringApi.getServices(),
    refetchInterval: 5000,
  });

  const { data: history = [], isError: historyError } = useQuery({
    queryKey: ['monitoring', 'metrics-history'],
    queryFn: () => monitoringApi.getMetricsHistory(),
    refetchInterval: 20000,
  });

  // Explicit hover tracking so `<Tooltip active={...}>` below is fully
  // controlled by real mouse events rather than Recharts' own internal
  // `isTooltipActive` state. That internal state is what caused kamchilik
  // #8 (tooltip stays pinned with no one hovering): Recharts'
  // getDerivedStateFromProps treats every new `data` array reference as a
  // "data changed" event and rebuilds its tooltip position from the
  // last-known mouse coordinates while carrying `isTooltipActive` over
  // verbatim — so a tooltip that was active at the moment of any data
  // refresh (this chart's own 20s poll, not just an unrelated re-render)
  // stays visually pinned open even after the mouse has moved away. The
  // `metrics` memoization below (stable `data` reference across re-renders
  // the *sibling* 5s `services` poll causes) only prevented the more
  // frequent, spurious version of this; it did nothing for the chart's own
  // legitimate data refresh doing the exact same thing every 20s.
  const [memHovering, setMemHovering] = useState(false);
  const [goroutineHovering, setGoroutineHovering] = useState(false);

  // Memoized on `history` (not recomputed on every render) so the Line/Area
  // charts receive a stable `data` array reference across unrelated
  // re-renders — e.g. the sibling `services` query refetching every 5s.
  const metrics: MetricNode[] = useMemo(
    () =>
      history.map((sample) => ({
        time: new Date(sample.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        memoryUsage: Math.round(sample.memory_usage),
        goroutines: sample.goroutines,
        heapMb: Math.round(sample.heap_alloc_mb),
      })),
    [history],
  );

  const latest = history.length ? history[history.length - 1] : undefined;
  const memoryUsage = latest ? Math.round(latest.memory_usage) : 0;
  const heapMb = latest ? Math.round(latest.heap_alloc_mb) : 0;
  const goroutines = latest ? latest.goroutines : 0;

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)] flex items-center gap-2">
            {t('monitoring.title')} <span className="live-dot w-2 h-2 bg-green-500 rounded-full" />
          </h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('monitoring.subtitle')}</p>
        </div>
      </div>

      {/* Numerical Stats */}
	  <OperationsPanel />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] flex items-center gap-4">
          <div className="w-12 h-12 bg-green-500/10 text-green-500 rounded-xl flex items-center justify-center border border-green-500/20">
            <HardDrive size={22} />
          </div>
          <div>
            <p className="text-xxs text-[var(--chrome-text-500)] uppercase font-semibold">{t('monitoring.memoryUsage')}</p>
            <h3 className="text-2xl font-extrabold text-[var(--chrome-text-white)]">{memoryUsage}%</h3>
          </div>
        </div>
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-500/10 text-blue-500 rounded-xl flex items-center justify-center border border-blue-500/20">
            <Cpu size={22} />
          </div>
          <div>
            <p className="text-xxs text-[var(--chrome-text-500)] uppercase font-semibold">{t('monitoring.heapAllocated')}</p>
            <h3 className="text-2xl font-extrabold text-[var(--chrome-text-white)]">{heapMb} MB</h3>
          </div>
        </div>
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] flex items-center gap-4">
          <div className="w-12 h-12 bg-cyan-500/10 text-cyan-500 rounded-xl flex items-center justify-center border border-cyan-500/20">
            <Network size={22} />
          </div>
          <div>
            <p className="text-xxs text-[var(--chrome-text-500)] uppercase font-semibold">{t('monitoring.activeGoroutines')}</p>
            <h3 className="text-2xl font-extrabold text-[var(--chrome-text-white)]">{goroutines}</h3>
          </div>
        </div>
      </div>

      {/* Charts section */}
	  {historyError && <p role="alert" className="text-red-400">{t('common.error')}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('monitoring.memoryChartTitle')}</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics} onMouseEnter={() => setMemHovering(true)} onMouseLeave={() => setMemHovering(false)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" hide />
                <YAxis domain={[0, 100]} />
                <Tooltip isAnimationActive={false} active={memHovering} />
                <Line type="monotone" dataKey="memoryUsage" stroke="#3B82F6" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('monitoring.goroutineChartTitle')}</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics} onMouseEnter={() => setGoroutineHovering(true)} onMouseLeave={() => setGoroutineHovering(false)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" hide />
                <YAxis domain={[0, 'auto']} />
                <Tooltip isAnimationActive={false} active={goroutineHovering} />
                <Area type="monotone" dataKey="goroutines" stroke="#10B981" fill="#10B981" fillOpacity={0.1} strokeWidth={2} dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Services status */}
      <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)]">
        <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('monitoring.serviceStatusTitle')}</h4>
		{servicesError && <p role="alert" className="text-red-400">{t('common.error')}</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((srv) => (
            <div key={srv.id} className="bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] p-4 border border-[color-mix(in_srgb,var(--chrome-border-800)_40%,transparent)] rounded-xl space-y-2 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[var(--chrome-text-200)]">{srv.name}</span>
                <span className={`w-2.5 h-2.5 rounded-full live-dot inline-block ${statusDotClass(srv.status)}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
