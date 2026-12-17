import React from 'react';
import { 
  Users, 
  ShieldAlert, 
  Layers, 
  Activity, 
  ArrowUpRight, 
  ArrowDownRight,
  TrendingUp
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { sensorsApi } from '../api/sensors';
import { militaryApi } from '../api/military';
import { usersApi } from '../api/users';
import { entitiesApi } from '../api/entities';
import { monitoringApi } from '../api/monitoring';
import { securityApi } from '../api/security';
import { type AlertSeverity } from '../api/alerts';
import { useLiveAlerts } from '../hooks/useLiveAlerts';
import { useT } from '../hooks/useT';
import { DataBoundary } from '../components/ui/DataBoundary';

const ALERT_SEVERITY_DOT: Record<AlertSeverity, string> = {
  critical: 'bg-red-500', high: 'bg-orange-500', medium: 'bg-amber-500', low: 'bg-blue-500',
};

export const Dashboard: React.FC = () => {
  const t = useT();
  const sensorStatsQuery = useQuery({ queryKey: ['dash-sensors'], queryFn: sensorsApi.stats });
  const milStatsQuery = useQuery({ queryKey: ['dash-mil'], queryFn: militaryApi.stats });
  const usersQuery = useQuery({ queryKey: ['dash-users'], queryFn: () => usersApi.getUsers() });
  const entityTypesQuery = useQuery({ queryKey: ['dash-types'], queryFn: entitiesApi.getEntityTypes });
  const historyQuery = useQuery({ queryKey: ['dash-metrics-history'], queryFn: monitoringApi.getMetricsHistory, refetchInterval: 30_000 });
  const servicesQuery = useQuery({ queryKey: ['dash-services'], queryFn: monitoringApi.getServices, refetchInterval: 30_000 });
  const incidentsQuery = useQuery({ queryKey: ['dash-incidents'], queryFn: securityApi.listIncidents });
  const sensorStats = sensorStatsQuery.data;
  const milStats = milStatsQuery.data;
  const users = usersQuery.data;
  const entityTypes = entityTypesQuery.data;
  // Use the latest authorized page as the source of truth. Retaining old
  // unioned records could resurrect alerts removed by a clearance change.
  const { alerts: recentAlerts, status: liveAlertsStatus, error: alertsError, loading: alertsLoading } = useLiveAlerts(5);

  const stats = [
    { name: t('dashboard.statTotalUsers'), value: users ? String(users.length) : '—', icon: Users, trend: 'live', up: true, color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { name: t('dashboard.statSensorsOnline'), value: sensorStats ? `${sensorStats.online}/${sensorStats.total}` : '—', icon: Activity, trend: `${sensorStats?.degraded ?? 0} deg`, up: true, color: 'text-green-500', bg: 'bg-green-500/10' },
    { name: t('dashboard.statThreatTracks'), value: milStats ? String(milStats.threats) : '—', icon: ShieldAlert, trend: `${milStats?.critical_threats ?? 0} crit`, up: false, color: 'text-red-500', bg: 'bg-red-500/10' },
    { name: t('dashboard.statActiveMissions'), value: milStats ? String(milStats.active_missions) : '—', icon: Layers, trend: 'ops', up: true, color: 'text-purple-500', bg: 'bg-purple-500/10' },
  ];

  // Live backend runtime memory & goroutine telemetry series
  const telemetrySeries = (historyQuery.data ?? []).slice(-24).map((s) => ({
    time: new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    heapMb: Number(s.heap_alloc_mb.toFixed(1)),
    goroutines: s.goroutines,
  }));

  // Entity distribution from the live ontology (grouped by type).
  const entityData = (entityTypes ?? [])
    .slice(0, 6)
    .map((t) => ({ name: t.name, value: t.count, color: t.color }));

  const recentIncidents = (incidentsQuery.data ?? []).slice(0, 4);
  const coreServices = servicesQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 bg-gradient-to-r from-gray-900 to-slate-900 border border-[var(--chrome-border-800)] rounded-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)] flex items-center gap-2">
            {t('dashboard.title')} <span className="live-dot w-2.5 h-2.5 bg-green-500 rounded-full inline-block" />
          </h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--chrome-bg-800)_80%,transparent)] px-4 py-2 rounded-xl border border-[color-mix(in_srgb,var(--chrome-border-700)_50%,transparent)]">
          <TrendingUp size={16} className="text-blue-400" />
          <span className="text-xs font-semibold text-[var(--chrome-text-300)]">{t('dashboard.allNodesOperational')}</span>
        </div>
      </div>

      <DataBoundary mode="banner" queries={[sensorStatsQuery, milStatsQuery, usersQuery, entityTypesQuery, historyQuery, servicesQuery, incidentsQuery]} />

      {/* Grid Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div key={idx} className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] flex items-center justify-between card-hover">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-[var(--chrome-text-400)] uppercase tracking-wider">{stat.name}</span>
                <h3 className="text-3xl font-extrabold text-[var(--chrome-text-white)]">{stat.value}</h3>
                <div className="flex items-center gap-1.5 mt-2">
                  {stat.up ? (
                    <ArrowUpRight size={14} className="text-green-500" />
                  ) : (
                    <ArrowDownRight size={14} className="text-red-500" />
                  )}
                  <span className={`text-xs font-bold ${stat.up ? 'text-green-500' : 'text-red-500'}`}>{stat.trend}</span>
                  <span className="text-xxs text-[var(--chrome-text-500)] font-medium">{t('dashboard.vsLastMonth')}</span>
                </div>
              </div>
              <div className={`w-12 h-12 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center border border-[var(--chrome-border-800)]`}>
                <Icon size={22} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Chart Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('dashboard.trafficTitle')}</h4>
          <div className="h-80">
            {telemetrySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--chrome-text-500)]">
                {historyQuery.isLoading ? t('common.loading') : t('common.empty')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={telemetrySeries}>
                  <defs>
                    <linearGradient id="requestsGlow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="time" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="heapMb" name="Heap (MB)" stroke="#3B82F6" fillOpacity={1} fill="url(#requestsGlow)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] flex flex-col justify-between">
          <div>
            <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('dashboard.ontologyChartTitle')}</h4>
            <div className="h-60 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={entityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {entityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {entityData.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2 text-xs">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                <span className="text-[var(--chrome-text-400)]">{item.name} ({item.value})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Underworld / Lower Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Recent live alerts */}
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4 flex items-center gap-2">
            {t('dashboard.liveAlertsTitle')}
            <span className={`w-2 h-2 rounded-full ${liveAlertsStatus === 'live' ? 'live-dot bg-green-500' : 'bg-[var(--chrome-bg-600)]'}`} title={liveAlertsStatus} />
          </h4>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {recentAlerts.map((a) => (
              <div key={a.id} className="flex items-start gap-2.5 text-sm">
                <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${ALERT_SEVERITY_DOT[a.severity]}`} />
                <div className="min-w-0">
                  <p className="font-medium text-[var(--chrome-text-200)] truncate">{a.title}</p>
                  <p className="text-xxs text-[var(--chrome-text-500)] truncate">{a.rule_name} &middot; {new Date(a.created_at).toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
            {alertsError && <p role="alert" className="text-xs text-amber-400 text-center py-6">{t('common.error')}</p>}
            {alertsLoading && <p className="text-xs text-[var(--chrome-text-400)] text-center py-6">{t('common.loading')}</p>}
            {!alertsError && !alertsLoading && recentAlerts.length === 0 && <p className="text-xs text-[var(--chrome-text-600)] text-center py-6">{t('dashboard.noLiveAlerts')}</p>}
          </div>
        </div>

        {/* Recent Incidents */}
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4 flex items-center gap-2">
            {t('dashboard.threatIndicatorsTitle')} <span className="live-dot-red w-2 h-2 bg-red-500 rounded-full" />
          </h4>
          <div className="divide-y divide-gray-800 space-y-3">
            {recentIncidents.length === 0 ? (
              <p className="text-xs text-[var(--chrome-text-500)] py-6 text-center">{t('common.empty')}</p>
            ) : (
              recentIncidents.map(inc => (
                <div key={inc.id} className="pt-3 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <h5 className="font-semibold text-[var(--chrome-text-200)] truncate">{inc.title}</h5>
                    <p className="text-xs text-[var(--chrome-text-500)] truncate">{t('dashboard.targetLabel')} {inc.sourceIp || inc.affectedAssets[0] || '—'} · {new Date(inc.timestamp).toLocaleTimeString()}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-xxs font-bold uppercase ${
                      inc.severity === 'critical' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                      inc.severity === 'high' ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20' :
                      'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20'
                    }`}>
                      {inc.severity}
                    </span>
                    <span className="text-xs text-[var(--chrome-text-400)] font-medium">{inc.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* System Node Telemetry */}
        <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)]">
          <h4 className="text-base font-bold text-[var(--chrome-text-white)] mb-4">{t('dashboard.coreNodeServicesTitle')}</h4>
          <div className="space-y-3.5">
            {coreServices.length === 0 ? (
              <p className="text-xs text-[var(--chrome-text-500)] py-6 text-center">{servicesQuery.isLoading ? t('common.loading') : t('common.empty')}</p>
            ) : (
              coreServices.map((node) => (
                <div key={node.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${
                      node.status === 'healthy' ? 'live-dot bg-green-500' :
                      node.status === 'degraded' ? 'live-dot-amber bg-amber-500' :
                      'live-dot-red bg-red-500'
                    }`} />
                    <span className="font-medium text-[var(--chrome-text-300)]">{node.name}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[var(--chrome-text-400)] capitalize">{node.status}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
