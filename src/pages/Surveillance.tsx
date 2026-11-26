import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash, Cctv, Plane, Radar, RadioTower, Video, ScanFace, RefreshCw, Pause, Play, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { sensorsApi, type Sensor, type SensorInput } from '../api/sensors';
import { useT } from '../hooks/useT';
import {useSurveillanceCopy} from './SurveillanceCopy';

const EMPTY: SensorInput = {
  name: '', type: 'camera', status: 'online', lat: 41.31, lng: 69.28,
  area: '', coverage_radius: 200, resolution: '1080p', classification: 'confidential',
};

const TYPE_ICON: Record<string, LucideIcon> = {
  camera: Cctv, drone: Plane, radar: Radar, sigint: RadioTower,
};
const STATUS_COLOR: Record<string, string> = {
  online: 'text-green-400', degraded: 'text-amber-400', offline: 'text-[var(--accent-red-soft)]',
};

export const Surveillance: React.FC = () => {
  const t = useT();
  const qc = useQueryClient();
  const copy=useSurveillanceCopy();
  const [running,setRunning]=useState(true),[clock,setClock]=useState(Date.now());
  const policy={refetchInterval:running?5000:false as false,refetchIntervalInBackground:false,retry:false};
  const sensorsQuery=useQuery({ queryKey: ['adm-sensors'], queryFn: sensorsApi.list,...policy });
  const statsQuery=useQuery({ queryKey: ['adm-sensor-stats'], queryFn: sensorsApi.stats,...policy });
  const detectionsQuery=useQuery({ queryKey: ['adm-detections'], queryFn: sensorsApi.detections,...policy });
  const sensors=sensorsQuery.isError?[]:sensorsQuery.data??[],stats=statsQuery.isError?undefined:statsQuery.data,detections=detectionsQuery.isError?[]:detectionsQuery.data??[];
  const [search,setSearch]=useState(''),[type,setType]=useState('all'),[status,setStatus]=useState('all'),[page,setPage]=useState(1);
  const [sensorId,setSensorId]=useState(''),[period,setPeriod]=useState('24'),[confidence,setConfidence]=useState(0),[deleteError,setDeleteError]=useState('');
  const refresh=()=>{void sensorsQuery.refetch();void statsQuery.refetch();void detectionsQuery.refetch();};
  const updated=Math.min(sensorsQuery.dataUpdatedAt,statsQuery.dataUpdatedAt,detectionsQuery.dataUpdatedAt);
  const stale=sensorsQuery.isError||statsQuery.isError||detectionsQuery.isError||(running&&updated>0&&clock-updated>15000);
  const filtered=sensors.filter(s=>(type==='all'||s.type===type)&&(status==='all'||s.status===status)&&`${s.name} ${s.area}`.toLowerCase().includes(search.trim().toLowerCase()));
  const pages=Math.max(1,Math.ceil(filtered.length/15)),currentPage=Math.min(page,pages),rows=filtered.slice((currentPage-1)*15,currentPage*15);
  const hits=detections.filter(d=>{const at=Date.parse(d.timestamp);return (!sensorId||d.sensor_id===sensorId)&&Number.isFinite(d.confidence)&&d.confidence*100>=confidence&&(period==='all'||(Number.isFinite(at)&&at<=clock&&at>=clock-Number(period)*3600000));});
  useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[]);
  useEffect(()=>setPage(1),[search,type,status]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Sensor | null>(null);
  const [form, setForm] = useState<SensorInput>(EMPTY);
  const [err, setErr] = useState('');

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['adm-sensors'] });
    qc.invalidateQueries({ queryKey: ['adm-sensor-stats'] });
  };
  const createM = useMutation({ mutationFn: (i: SensorInput) => sensorsApi.create(i), onSuccess: () => { invalidate(); close(); }, onError: () => setErr(t('surveillance.createFailedError')) });
  const updateM = useMutation({ mutationFn: (v: { id: string; i: SensorInput }) => sensorsApi.update(v.id, v.i), onSuccess: () => { invalidate(); close(); }, onError: () => setErr(t('surveillance.updateFailedError')) });
  const deleteM = useMutation({ mutationFn: (id: string) => sensorsApi.remove(id), onSuccess:(_,id)=>{setDeleteError('');if(sensorId===id)setSensorId('');invalidate();},onError:()=>setDeleteError(copy.deleteFailed) });

  const open = (s?: Sensor) => {
    setErr('');
    if (s) { setEditing(s); setForm({ name: s.name, type: s.type, status: s.status, lat: s.lat, lng: s.lng, area: s.area, coverage_radius: s.coverage_radius, resolution: s.resolution, classification: s.classification }); }
    else { setEditing(null); setForm({...EMPTY}); }
    setModal(true);
  };
  const close = () => { setModal(false); setEditing(null); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if(!form.name.trim()||!Number.isFinite(form.lat)||Math.abs(form.lat)>90||!Number.isFinite(form.lng)||Math.abs(form.lng)>180||!Number.isInteger(form.coverage_radius)||form.coverage_radius<0||form.coverage_radius>1000000){setErr(copy.invalid);return;}
    if (editing) updateM.mutate({ id: editing.id, i: form });
    else createM.mutate(form);
  };
  const del = (s: Sensor) => { if (confirm(`${t('surveillance.confirmDecommission')} "${s.name}"?`)) deleteM.mutate(s.id); };

  const tiles = stats ? [
    { label: t('surveillance.statSensors'), value: stats.total, color: 'text-blue-400' },
    { label: t('surveillance.statOnline'), value: stats.online, color: 'text-green-400' },
    { label: t('surveillance.statDegraded'), value: stats.degraded, color: 'text-amber-400' },
    { label: t('surveillance.statOffline'), value: stats.offline, color: 'text-[var(--accent-red-soft)]' },
    { label: t('surveillance.statHits24h'), value: stats.detections_24h, color: 'text-violet-400' },
    { label: copy.identified, value: stats.identified_hits, color: 'text-fuchsia-400' },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)]">{t('surveillance.title')}</h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('surveillance.subtitle')}</p>
        </div>
        <button onClick={() => open()} className="btn-primary px-4 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2">
          <Plus size={16} /> <span>{t('surveillance.deploySensor')}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs"><div role="status" className={stale?'text-amber-400':'text-[var(--chrome-text-400)]'}>{stale?copy.stale:running?copy.live:copy.paused}{updated>0&&<span className="block mt-1">{copy.updated}: {dateLabel(new Date(updated).toISOString())}</span>}</div><div className="flex gap-2"><button className="flex items-center gap-2 px-3 py-2 border border-[var(--chrome-border-800)] rounded-lg" onClick={()=>setRunning(v=>!v)}>{running?<Pause size={14}/>:<Play size={14}/>} {running?copy.pause:copy.resume}</button><button className="flex items-center gap-2 px-3 py-2 border border-[var(--chrome-border-800)] rounded-lg" disabled={sensorsQuery.isFetching||statsQuery.isFetching||detectionsQuery.isFetching} onClick={refresh}><RefreshCw size={14}/>{copy.refresh}</button></div></div>
      {sensors.some(s=>s.feed_url?.startsWith('sim://'))&&<p className="text-xs text-[var(--chrome-text-400)] rounded-xl border border-blue-500/20 p-3 bg-blue-500/5">{copy.demo}</p>}
      {statsQuery.isPending&&<p role="status">{copy.loading}</p>}{statsQuery.isError&&<ReadError text={copy.failed} retry={copy.retry} onRetry={()=>void statsQuery.refetch()}/>}
      {deleteError&&<p role="alert" className="text-red-400">{deleteError}</p>}
      {/* stat tiles */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="card rounded-2xl p-4 border border-[var(--chrome-border-800)]">
            <p className="text-xs text-[var(--chrome-text-500)] uppercase tracking-wider">{t.label}</p>
            <p className={`text-2xl font-bold mt-1 ${t.color}`}>{t.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* sensor table */}
        <div className="xl:col-span-2 glass rounded-2xl border border-[var(--chrome-border-800)] overflow-hidden min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4"><label className="text-xs">{copy.search}<input className="inp mt-2" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="text-xs">{copy.type}<select className="inp mt-2" value={type} onChange={e=>setType(e.target.value)}><option value="all">{copy.all}</option>{['camera','drone','radar','sigint','thermal','motion'].map(v=><option key={v}>{v}</option>)}</select></label><label className="text-xs">{copy.status}<select className="inp mt-2" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">{copy.all}</option>{['online','degraded','offline'].map(v=><option key={v}>{v}</option>)}</select></label></div>
          {sensorsQuery.isPending&&<p className="p-4" role="status">{copy.loading}</p>}{sensorsQuery.isError&&<ReadError text={copy.failed} retry={copy.retry} onRetry={()=>void sensorsQuery.refetch()}/>}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--chrome-border-800)] bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] text-[var(--chrome-text-400)] text-xs font-semibold uppercase tracking-wider">
                  <th className="p-4">{t('surveillance.table.sensor')}</th><th className="p-4">{t('surveillance.table.type')}</th><th className="p-4">{t('surveillance.table.status')}</th>
                  <th className="p-4">{t('surveillance.table.area')}</th><th className="p-4">{t('surveillance.table.coverage')}</th><th className="p-4 text-right">{t('surveillance.table.manage')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {rows.map((s) => {
                  const Icon = TYPE_ICON[s.type] || Video;
                  return (
                    <tr key={s.id} className="table-row-hover text-sm">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-900/30 text-blue-400 flex items-center justify-center border border-blue-500/20"><Icon size={16} /></div>
                          <div><button aria-pressed={sensorId===s.id} onClick={()=>setSensorId(id=>id===s.id?'':s.id)} className="font-semibold text-left text-[var(--chrome-text-200)]">{s.name}</button><p className="text-xs text-[var(--chrome-text-500)]">{s.resolution} · {s.classification}</p><p className="text-xs text-[var(--chrome-text-500)] mt-1">{copy.heartbeat}: {dateLabel(s.last_heartbeat)}</p>{Number.isFinite(Date.parse(s.last_heartbeat))&&clock-Date.parse(s.last_heartbeat)>15*60000&&<small className="text-amber-400">{copy.old}</small>}</div>
                        </div>
                      </td>
                      <td className="p-4 capitalize text-[var(--chrome-text-300)]">{s.type}</td>
                      <td className="p-4">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${STATUS_COLOR[s.status] || 'text-[var(--chrome-text-400)]'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${s.status === 'online' ? 'bg-green-500 live-dot' : s.status === 'degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />{s.status}
                        </span>
                      </td>
                      <td className="p-4 text-[var(--chrome-text-400)]">{s.area}</td>
                      <td className="p-4 text-[var(--chrome-text-400)]">{(s.coverage_radius / 1000).toFixed(s.coverage_radius >= 1000 ? 1 : 2)} km</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button aria-label={`${t('common.edit')}: ${s.name}`} onClick={() => open(s)} title={t('common.edit')} className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20"><Edit2 size={14} /></button>
                          <button aria-label={`${t('surveillance.decommissionTooltip')}: ${s.name}`} disabled={deleteM.isPending} onClick={() => del(s)} title={t('surveillance.decommissionTooltip')} className="p-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20"><Trash size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!sensorsQuery.isPending&&!sensorsQuery.isError&&!rows.length&&<tr><td colSpan={6} className="p-8 text-center text-[var(--chrome-text-400)] text-sm">{sensors.length?copy.noMatches:t('surveillance.noSensorsDeployed')}</td></tr>}
              </tbody>
            </table>
          </div>
          {!sensorsQuery.isError&&!sensorsQuery.isPending&&<div className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"><span>{copy.count}: {rows.length} / {filtered.length}</span><div className="flex gap-3"><button disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>{copy.previous}</button><span>{currentPage} / {pages}</span><button disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>{copy.next}</button><button onClick={()=>{setSearch('');setType('all');setStatus('all');}}>{copy.clear}</button></div></div>}
          <p className="px-4 pb-4 text-xs text-[var(--chrome-text-500)]">{copy.healthNote}</p>
        </div>

        {/* detections */}
        <div className="glass rounded-2xl border border-[var(--chrome-border-800)] p-4 min-w-0">
          <h2 className="text-sm font-bold text-[var(--chrome-text-200)] flex items-center gap-2 mb-3"><ScanFace size={15} className="text-fuchsia-400" /> {t('surveillance.recentDetections')}</h2>
          <div className="grid gap-3 mb-4 text-xs"><label>{copy.sensor}<select className="inp mt-1" value={sensorId} onChange={e=>setSensorId(e.target.value)}><option value="">{copy.all}</option>{sensors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><label>{copy.period}<select className="inp mt-1" value={period} onChange={e=>setPeriod(e.target.value)}><option value="24">{copy.day}</option><option value="1">{copy.hour}</option><option value="all">{copy.all}</option></select></label><label>{copy.confidence}<input className="inp mt-1" type="number" min="0" max="100" value={confidence} onChange={e=>setConfidence(Math.max(0,Math.min(100,Number(e.target.value))))}/></label></div></div><p className="text-xs text-[var(--chrome-text-500)] mb-3">{copy.sample}</p>
          {detectionsQuery.isPending&&<p role="status">{copy.loading}</p>}{detectionsQuery.isError&&<ReadError text={copy.failed} retry={copy.retry} onRetry={()=>void detectionsQuery.refetch()}/>}
          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
            {hits.map((d) => (
              <div key={d.id} className="bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] border border-[color-mix(in_srgb,var(--chrome-border-800)_60%,transparent)] rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--chrome-text-200)]">{d.entity_name || t('surveillance.unidentified')}</span>
                  <span className={`text-xxs font-bold px-1.5 py-0.5 rounded ${d.confidence >= 0.85 ? 'text-green-400' : d.confidence >= 0.7 ? 'text-amber-400' : 'text-[var(--chrome-text-400)]'}`}>{(d.confidence * 100).toFixed(0)}%</span>
                </div>
                <p className="text-xxs text-[var(--chrome-text-500)] mt-0.5">{d.kind.replace('_', ' ')} · {d.sensor_name}</p>
                <p className="text-xs text-[var(--chrome-text-400)] mt-1">{d.area}</p><time className="block text-xs text-[var(--chrome-text-500)] mt-1" dateTime={d.timestamp}>{dateLabel(d.timestamp)}</time>
              </div>
            ))}
            {!detectionsQuery.isPending&&!detectionsQuery.isError&&!hits.length&&<p className="text-xs text-[var(--chrome-text-400)] text-center py-6">{t('surveillance.noDetections')}</p>}
          </div>
        </div>
      </div>

      {/* create/edit modal */}
      {modal && (
        <DialogSurface busy={createM.isPending||updateM.isPending} onClose={close} label={editing?t('surveillance.editSensor'):t('surveillance.deployNewSensor')}>
          <div className="glass w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[var(--chrome-border-800)]">
            <div className="p-6 border-b border-[var(--chrome-border-800)] bg-[color-mix(in_srgb,var(--chrome-bg-950)_50%,transparent)]">
              <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-bold text-[var(--chrome-text-white)]">{editing ? t('surveillance.editSensor') : t('surveillance.deployNewSensor')}</h3><button aria-label={copy.close} disabled={createM.isPending||updateM.isPending} onClick={close}><X size={18}/></button></div>
              <p className="text-xs text-[var(--chrome-text-500)] mt-0.5">{editing ? editing.id : t('surveillance.registerAssetHint')}</p>
            </div>
            <form onSubmit={submit} className="p-6 space-y-4">
              <fieldset disabled={createM.isPending||updateM.isPending} className="space-y-4">
              {err && <div role="alert" className="text-xs text-[var(--accent-red-soft)] bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{err}</div>}
              <div className="grid grid-cols-2 gap-4">
                <Field label={t('surveillance.fieldName')} span2><input autoFocus required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="inp" placeholder={t('surveillance.namePlaceholder')} /></Field>
                <Field label={t('surveillance.fieldType')}><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="inp"><option value="camera">{t('surveillance.typeCamera')}</option><option value="drone">{t('surveillance.typeDrone')}</option><option value="radar">{t('surveillance.typeRadar')}</option><option value="sigint">{t('surveillance.typeSigint')}</option><option value="motion">motion</option><option value="thermal">{t('surveillance.typeThermal')}</option></select></Field>
                <Field label={t('surveillance.fieldStatus')}><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="inp"><option value="online">{t('surveillance.statOnline')}</option><option value="degraded">{t('surveillance.statDegraded')}</option><option value="offline">{t('surveillance.statOffline')}</option></select></Field>
                <Field label={t('surveillance.fieldArea')} span2><input maxLength={200} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="inp" placeholder={t('surveillance.areaPlaceholder')} /></Field>
                <Field label={t('surveillance.fieldLatitude')}><input required type="number" min="-90" max="90" step="any" value={Number.isFinite(form.lat)?form.lat:''} onChange={(e) => setForm({ ...form, lat: e.target.valueAsNumber })} className="inp" /></Field>
                <Field label={t('surveillance.fieldLongitude')}><input required type="number" min="-180" max="180" step="any" value={Number.isFinite(form.lng)?form.lng:''} onChange={(e) => setForm({ ...form, lng: e.target.valueAsNumber })} className="inp" /></Field>
                <Field label={t('surveillance.fieldCoverage')}><input required type="number" min="0" max="1000000" step="1" value={Number.isFinite(form.coverage_radius)?form.coverage_radius:''} onChange={(e) => setForm({ ...form, coverage_radius: e.target.valueAsNumber })} className="inp" /></Field>
                <Field label={t('surveillance.fieldResolution')}><input maxLength={100} value={form.resolution} onChange={(e) => setForm({ ...form, resolution: e.target.value })} className="inp" placeholder={t('surveillance.resolutionPlaceholder')} /></Field>
                <Field label={t('surveillance.fieldClassification')} span2><select value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })} className="inp"><option value="public">public</option><option value="internal">{t('surveillance.classInternal')}</option><option value="confidential">{t('surveillance.classConfidential')}</option><option value="secret">{t('surveillance.classSecret')}</option></select></Field>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--chrome-border-800)]">
                <button type="button" onClick={close} className="px-4 py-2 border border-[var(--chrome-border-800)] rounded-xl text-sm font-semibold text-[var(--chrome-text-400)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_30%,transparent)]">{t('common.cancel')}</button>
                <button type="submit" disabled={createM.isPending || updateM.isPending} className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-50">{editing ? t('surveillance.saveChanges') : t('surveillance.deploySensor')}</button>
              </div>
              </fieldset>
            </form>
          </div>
        </DialogSurface>
      )}
    </div>
  );
};

const Field: React.FC<{ label: string; span2?: boolean; children: React.ReactNode }> = ({ label, span2, children }) => (
  <label className={span2 ? 'col-span-2' : ''}>
    <span className="block text-xs font-semibold text-[var(--chrome-text-400)] uppercase mb-1.5">{label}</span>
    {children}
  </label>
);

function dateLabel(value:string){const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat(undefined,{dateStyle:'short',timeStyle:'medium'}).format(date):'—';}
function ReadError({text,retry,onRetry}:{text:string;retry:string;onRetry:()=>void}){return <div role="alert" className="p-4 text-sm text-red-400"><p>{text}</p><button className="mt-2 underline" onClick={onRetry}>{retry}</button></div>;}
function DialogSurface({busy,onClose,label,children}:{busy:boolean;onClose:()=>void;label:string;children:React.ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const node=dialog.current;if(node){if(typeof node.showModal==='function')node.showModal();else node.setAttribute('open','');node.querySelector<HTMLInputElement>('input')?.focus();}return()=>{node?.close?.();previous?.focus();};},[]);
 return <dialog ref={dialog} aria-label={label} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} className="m-auto p-0 bg-[var(--chrome-bg-950)] text-[var(--chrome-text-200)] rounded-2xl border-0 overflow-y-auto backdrop:bg-black/70" style={{width:'calc(100% - 32px)',maxWidth:'32rem',maxHeight:'calc(100dvh - 32px)'}}>{children}</dialog>;
}
