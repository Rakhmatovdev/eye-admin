import React, { useEffect, useMemo, useState } from 'react';
import { Shield, Check, Save, Lock, Play, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rolesApi, type ABACDecision } from '../api/roles';
import { apiErrorMessage } from '../api/client';
import type { Role } from '../types';
import { useT } from '../hooks/useT';
import { DataBoundary } from '../components/ui/DataBoundary';

export const Roles: React.FC = () => {
  const t = useT();
  const queryClient = useQueryClient();

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: rolesApi.getRoles,
  });
  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const rolesLoading = rolesQuery.isLoading;

  const permissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: rolesApi.getPermissions,
  });
  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);

  const [selectedRole, setSelectedRole] = useState('');
  const [abacRole, setAbacRole] = useState('analyst');
  const [abacClearance, setAbacClearance] = useState(1);
  const [abacIsAdmin, setAbacIsAdmin] = useState(false);
  const [abacObjectType, setAbacObjectType] = useState('case');
  const [abacObjectClassification, setAbacObjectClassification] = useState('confidential');
  const [abacAction, setAbacAction] = useState('read');
  const [abacClientIP, setAbacClientIP] = useState('192.168.1.100');
  const [abacMFA, setAbacMFA] = useState(true);
  const [abacDecision, setAbacDecision] = useState<ABACDecision | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  const handleEvaluateABAC = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvaluating(true);
    try {
      const res = await rolesApi.evaluateABAC({
        subject: {
          roles: [abacRole],
          clearance_level: abacClearance,
          is_admin: abacIsAdmin,
        },
        object: {
          type: abacObjectType,
          classification: abacObjectClassification,
        },
        action: abacAction,
        context: {
          client_ip: abacClientIP,
          mfa_verified: abacMFA,
        },
      });
      setAbacDecision(res);
    } catch (err) {
      toast.error(apiErrorMessage(err, t('common.error')));
    } finally {
      setEvaluating(false);
    }
  };

  useEffect(() => {
    if (!selectedRole && roles.length) setSelectedRole(roles[0].id);
  }, [roles, selectedRole]);

  const toggleMutation = useMutation({
    mutationFn: async ({ roleId, key }: { roleId: string; key: string }) => {
      return await rolesApi.togglePermission(roleId, key);
    },
    onMutate: async ({ roleId, key }) => {
      await queryClient.cancelQueries({ queryKey: ['roles'] });
      const previous = queryClient.getQueryData<Role[]>(['roles']);
      queryClient.setQueryData<Role[]>(['roles'], (old) =>
        (old ?? []).map(r =>
          r.id === roleId
            ? {
                ...r,
                permissions: r.permissions.includes(key)
                  ? r.permissions.filter(p => p !== key)
                  : [...r.permissions, key],
              }
            : r
        )
      );
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(['roles'], context.previous);
      toast.error(apiErrorMessage(err, t('common.error')));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  const saveMatrixM = useMutation({
    mutationFn: async () => {
      if (!currentRole) return;
      const keyToId = new Map(permissions.map(p => [p.key, p.id]));
      const ids = currentRole.permissions.map(k => keyToId.get(k)).filter((v): v is string => !!v);
      await rolesApi.assignPermissions(currentRole.id, ids);
    },
    onSuccess: () => {
      toast.success(t('roles.saveSuccessAlert'));
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
    onError: (err) => {
      toast.error(apiErrorMessage(err, t('common.error')));
    },
  });

  const handleTogglePermission = (roleId: string, permKey: string) => {
    toggleMutation.mutate({ roleId, key: permKey });
  };

  const handleSaveMatrix = () => {
    saveMatrixM.mutate();
  };

  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const p of permissions) {
      if (!seen.includes(p.category)) seen.push(p.category);
    }
    return seen;
  }, [permissions]);

  const currentRole = roles.find(r => r.id === selectedRole);

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)]">{t('roles.title')}</h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('roles.subtitle')}</p>
        </div>
        <button
          onClick={handleSaveMatrix}
          className="btn-primary px-4 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
        >
          <Save size={16} />
          <span>{t('roles.saveChanges')}</span>
        </button>
      </div>

      <DataBoundary mode="banner" queries={[rolesQuery, permissionsQuery]} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Roles List */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-[var(--chrome-text-400)] uppercase tracking-wider">{t('roles.accessRoles')}</h4>
          {rolesLoading && (
            <div className="text-sm text-[var(--chrome-text-500)] p-4">{t('roles.loadingRoles')}</div>
          )}
          {roles.map(role => (
            <button
              key={role.id}
              onClick={() => setSelectedRole(role.id)}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 ${
                selectedRole === role.id
                  ? 'bg-blue-600/10 border-blue-500/50 text-blue-400 shadow-lg'
                  : 'bg-[color-mix(in_srgb,var(--chrome-bg-900)_50%,transparent)] border-[var(--chrome-border-800)] text-[var(--chrome-text-300)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_40%,transparent)]'
              }`}
            >
              <div className={`p-2 rounded-lg border ${
                selectedRole === role.id ? 'bg-blue-600/20 border-blue-500/20' : 'bg-[var(--chrome-bg-950)] border-[var(--chrome-border-800)]'
              }`}>
                <Shield size={18} />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-sm text-[var(--chrome-text-white)]">{role.displayName}</h5>
                <p className="text-xs text-[var(--chrome-text-500)] line-clamp-2 leading-relaxed">{role.description}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Permissions Grid */}
        <div className="lg:col-span-2 glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-6">
          <div>
            <h4 className="text-base font-bold text-[var(--chrome-text-white)]">
              {t('roles.privilegesFor')} {currentRole?.displayName ?? '—'}
            </h4>
            <p className="text-xs text-[var(--chrome-text-500)] mt-0.5">{t('roles.toggleHint')}</p>
          </div>

          <div className="space-y-6 overflow-y-auto max-h-[500px] pr-2">
            {categories.map(cat => {
              const catPerms = permissions.filter(p => p.category === cat);
              return (
                <div key={cat} className="space-y-2">
                  <h5 className="text-xs font-semibold text-[var(--chrome-text-500)] uppercase tracking-wider border-b border-[color-mix(in_srgb,var(--chrome-border-800)_50%,transparent)] pb-1">
                    {cat}
                  </h5>
                  <div className="space-y-2">
                    {catPerms.map(perm => {
                      const hasPerm = (currentRole?.permissions || []).includes(perm.key);
                      return (
                        <div
                          key={perm.key}
                          onClick={() => currentRole && handleTogglePermission(currentRole.id, perm.key)}
                          className="flex items-center justify-between p-3.5 bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] border border-[color-mix(in_srgb,var(--chrome-border-800)_50%,transparent)] rounded-xl cursor-pointer hover:border-[color-mix(in_srgb,var(--chrome-border-700)_50%,transparent)] transition-all"
                        >
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-[var(--chrome-text-300)]">{perm.name}</p>
                            <p className="text-xxs text-[var(--chrome-text-500)] font-medium">{t('roles.capabilityKeyLabel')} {perm.key}</p>
                          </div>
                          <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                            hasPerm
                              ? 'bg-blue-600 border-blue-500 text-white'
                              : 'border-[var(--chrome-border-800)] bg-[var(--chrome-bg-950)]'
                          }`}>
                            {hasPerm && <Check size={12} />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ABAC Dynamic Policy Simulator */}
      <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-600/10 border border-cyan-500/20 text-cyan-400">
            <Lock size={20} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--chrome-text-white)]">{t('roles.abacTitle')}</h3>
            <p className="text-xs text-[var(--chrome-text-400)] mt-0.5">{t('roles.abacSubtitle')}</p>
          </div>
        </div>

        <form onSubmit={handleEvaluateABAC} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.subjectRole')}</label>
              <select value={abacRole} onChange={e => setAbacRole(e.target.value)} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono">
                <option value="admin">Admin</option>
                <option value="analyst">Analyst</option>
                <option value="viewer">Viewer</option>
                <option value="operator">Operator</option>
                <option value="auditor">Auditor</option>
              </select>
            </div>
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.clearanceLevel')}</label>
              <select value={abacClearance} onChange={e => setAbacClearance(Number(e.target.value))} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono">
                <option value={0}>0 - Public</option>
                <option value={1}>1 - Internal</option>
                <option value={2}>2 - Confidential</option>
                <option value={3}>3 - Secret</option>
                <option value={4}>4 - Top Secret</option>
              </select>
            </div>
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.objectType')}</label>
              <input value={abacObjectType} onChange={e => setAbacObjectType(e.target.value)} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono" placeholder="case, entity..." />
            </div>
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.objectClassification')}</label>
              <select value={abacObjectClassification} onChange={e => setAbacObjectClassification(e.target.value)} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono">
                <option value="public">Public</option>
                <option value="internal">Internal</option>
                <option value="confidential">Confidential</option>
                <option value="secret">Secret</option>
              </select>
            </div>
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.action')}</label>
              <select value={abacAction} onChange={e => setAbacAction(e.target.value)} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono">
                <option value="read">Read</option>
                <option value="write">Write</option>
                <option value="delete">{t('common.delete')}</option>
                <option value="export">Export</option>
              </select>
            </div>
            <div>
              <label className="block text-xxs font-mono uppercase text-[var(--chrome-text-500)] mb-1">{t('roles.clientIP')}</label>
              <input value={abacClientIP} onChange={e => setAbacClientIP(e.target.value)} className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-xs text-[var(--chrome-text-200)] font-mono" placeholder="192.168.1.1" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap pt-2">
            <div className="flex items-center gap-4 text-xs font-mono">
              <label className="flex items-center gap-2 cursor-pointer text-[var(--chrome-text-300)]">
                <input type="checkbox" checked={abacMFA} onChange={e => setAbacMFA(e.target.checked)} className="rounded bg-gray-800 border-gray-700 text-blue-500" />
                <span>{t('roles.mfaVerified')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-[var(--chrome-text-300)]">
                <input type="checkbox" checked={abacIsAdmin} onChange={e => setAbacIsAdmin(e.target.checked)} className="rounded bg-gray-800 border-gray-700 text-blue-500" />
                <span>{t('roles.isAdmin')}</span>
              </label>
            </div>
            <button type="submit" disabled={evaluating} className="btn-primary px-4 py-2 rounded-xl text-xs font-mono font-bold text-white flex items-center gap-2 disabled:opacity-50">
              <Play size={14} />
              <span>{evaluating ? t('roles.evaluating') : t('roles.evaluateBtn')}</span>
            </button>
          </div>
        </form>

        {abacDecision && (
          <div className={`p-4 rounded-xl border font-mono text-xs space-y-2 ${
            abacDecision.permitted
              ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/20 border-rose-500/40 text-rose-300'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                {abacDecision.permitted ? <CheckCircle2 size={18} className="text-emerald-400" /> : <XCircle size={18} className="text-rose-400" />}
                <span>{abacDecision.permitted ? t('roles.decisionPermitted') : t('roles.decisionDenied')}</span>
              </div>
              <span className="text-xxs px-2 py-0.5 rounded border border-current opacity-80">
                {t('roles.clearanceStatus')}: {abacDecision.clearance_ok ? 'PASS' : 'RESTRICTED'}
              </span>
            </div>
            <p className="text-[var(--chrome-text-300)]">{abacDecision.reason}</p>
            {abacDecision.mask_fields && abacDecision.mask_fields.length > 0 && (
              <div className="pt-2 border-t border-[color-mix(in_srgb,var(--chrome-border-800)_40%,transparent)] text-xxs text-amber-300 space-y-1">
                <div className="flex items-center gap-1 font-bold">
                  <AlertTriangle size={13} />
                  <span>{t('roles.maskFieldsLabel')}</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {abacDecision.mask_fields.map((f) => (
                    <span key={f} className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 uppercase font-mono">
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {abacDecision.masked_preview && Object.keys(abacDecision.masked_preview).length > 0 && (
              <div className="pt-2 border-t border-[color-mix(in_srgb,var(--chrome-border-800)_40%,transparent)] space-y-1.5">
                <p className="text-xxs font-bold uppercase tracking-wider text-[var(--chrome-text-400)]">
                  DDM Preview (Natijaviy ko&apos;rinish)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {Object.entries(abacDecision.masked_preview).map(([k, v]) => (
                    <div key={k} className="p-2 rounded-lg bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)]">
                      <span className="block text-[10px] uppercase text-[var(--chrome-text-500)]">{k}</span>
                      <span className="text-xs text-[var(--chrome-text-200)] font-mono break-all">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
