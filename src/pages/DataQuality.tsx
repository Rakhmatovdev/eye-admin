import React, {useState} from 'react';
import MergeReview from './MergeReview';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Database, FileQuestion, RefreshCw } from 'lucide-react';
import { qualityApi } from '../api/quality';

export const DataQuality: React.FC = () => {
  const query = useQuery({ queryKey: ['data-quality'], queryFn: qualityApi.getOverview, refetchInterval: 60_000 });
  const history = useQuery({ queryKey: ['entity-merges'], queryFn: qualityApi.getMergeHistory });
  const queryClient = useQueryClient();
  const [reviewIds,setReviewIds]=useState<string[]|null>(null);
  const undo = useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => qualityApi.undoMerge(id, reason), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['data-quality'] }); void queryClient.invalidateQueries({ queryKey: ['entity-merges'] }); } });
  const data = query.data;
  const cards = data ? [
    { label: 'Entities audited', value: data.total_entities, icon: Database },
    { label: 'Missing identity', value: data.missing_identity, icon: FileQuestion },
    { label: 'Missing source', value: data.missing_source, icon: AlertTriangle },
    { label: 'Missing or invalid classification', value: data.missing_classification, icon: AlertTriangle },
    { label: `Stale entities (${data.stale_after_days}+ days or undated)`, value: data.stale_entities, icon: AlertTriangle },
    { label: 'Relationships with missing endpoints', value: data.orphan_relationships, icon: AlertTriangle },
    { label: 'Relationships without evidence references', value: data.unsourced_relationships, icon: FileQuestion },
    { label: 'Attachments without a valid SHA-256', value: data.unhashed_attachments, icon: FileQuestion },
  ] : [];
  return <div className="space-y-6">
    <div className="flex items-start justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-[var(--chrome-text-white)]">Data quality</h1><p className="mt-1 text-sm text-[var(--chrome-text-400)]">Live ontology checks. Duplicate groups are review suggestions; no records are changed automatically.</p></div>
      <button onClick={() => void query.refetch()} className="inline-flex items-center gap-2 rounded-lg border border-[var(--chrome-border-800)] px-3 py-2 text-sm text-[var(--chrome-text-300)]"><RefreshCw size={15}/> Refresh</button>
    </div>
    {query.isLoading && <p className="text-sm text-[var(--chrome-text-400)]">Loading quality metrics…</p>}
    {query.isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"><span>Could not load data-quality metrics. Admin access is required.</span><button type="button" onClick={() => void query.refetch()} className="underline font-semibold">Retry</button></div>}
    {reviewIds&&<MergeReview ids={reviewIds} onClose={()=>setReviewIds(null)} onMerged={()=>{void queryClient.invalidateQueries({queryKey:["data-quality"]});void queryClient.invalidateQueries({queryKey:["entity-merges"]});}}/>}
    {data && <>
      <p className="text-xs text-[var(--chrome-text-400)]">Scan started {new Date(data.checked_at).toLocaleString()}. Counts may change during the scan. Hash presence does not verify file integrity; use the attachment verification action for that.{query.isError ? ' Refresh failed; showing the last successful scan.' : ''}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-xl border border-[var(--chrome-border-800)] bg-[var(--chrome-bg-900)] p-5"><div className="flex items-center justify-between text-[var(--chrome-text-400)]"><span className="text-sm">{label}</span><Icon size={18}/></div><div className="mt-3 text-3xl font-semibold text-[var(--chrome-text-white)]">{value.toLocaleString()}</div></div>)}</div>
      <section className="overflow-hidden rounded-xl border border-[var(--chrome-border-800)] bg-[var(--chrome-bg-900)]">
        <div className="border-b border-[var(--chrome-border-800)] p-5"><h2 className="font-semibold text-[var(--chrome-text-white)]">Possible duplicate entities</h2><p className="mt-1 text-xs text-[var(--chrome-text-400)]">Same type and trimmed, case-normalized label/name. Each group shows up to 10 example IDs. Matching names alone do not prove identity.</p>{data.duplicate_groups_truncated && <p role="status" className="mt-2 text-xs text-amber-300">More than 100 groups found; showing the 100 largest groups.</p>}</div>
        {data.duplicate_groups.length ? <div className="divide-y divide-[var(--chrome-border-800)]">{data.duplicate_groups.map((group) => <div key={`${group.type}:${group.key}`} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="font-medium text-[var(--chrome-text-white)]">{group.key}</div><div className="mt-1 text-xs text-[var(--chrome-text-400)]">{group.type} · {group.count} records · Sample IDs: {group.entity_ids.join(', ')}</div></div><button disabled={group.entity_ids.length < 2} onClick={()=>setReviewIds(group.entity_ids)} className="rounded-lg border border-amber-500/30 px-3 py-2 text-xs text-amber-300 disabled:opacity-40">Review &amp; merge sample</button></div>)}</div> : <div className="flex items-center gap-2 p-6 text-sm text-emerald-300"><CheckCircle2 size={17}/> No duplicate groups found by this check.</div>}
        {undo.isError && <p role="alert" className="px-4 pb-4 text-sm text-red-300">{undo.error instanceof Error ? undo.error?.message : 'Merge operation failed.'}</p>}
      </section>
      <section className="overflow-hidden rounded-xl border border-[var(--chrome-border-800)] bg-[var(--chrome-bg-900)]"><div className="border-b border-[var(--chrome-border-800)] p-5"><h2 className="font-semibold text-[var(--chrome-text-white)]">Merge history</h2><p className="mt-1 text-xs text-[var(--chrome-text-400)]">Undo checks that the survivor and moved records still match their post-merge state.</p></div>{(history.data ?? []).map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--chrome-border-800)] p-4 text-xs"><div><div className="text-[var(--chrome-text-200)]">{row.loser_entity_id} → {row.winner_entity_id} · {row.reason}</div><div className="mt-1 text-[var(--chrome-text-500)]">{new Date(row.created_at).toLocaleString()} · {row.actor_id}{row.undone_at ? ` · Undone: ${row.undo_reason}` : ''}</div></div>{!row.undone_at && <button disabled={undo.isPending} onClick={() => { const reason = window.prompt('Reason for undoing this merge:'); if (reason?.trim()) undo.mutate({ id: row.id, reason: reason.trim() }); }} className="rounded-lg border border-red-500/30 px-3 py-2 text-red-300 disabled:opacity-40">Undo</button>}</div>)}{history.isError && <p role="alert" className="p-4 text-sm text-red-300">Could not load merge history.</p>}{history.data?.length === 0 && <p className="p-5 text-sm text-[var(--chrome-text-400)]">No entity merges have been recorded.</p>}</section>
    </>}
  </div>;
};



