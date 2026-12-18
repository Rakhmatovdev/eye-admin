import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Layers, Plus, Link } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { entitiesApi } from '../api/entities';
import type { EntityType } from '../types';
import { useT } from '../hooks/useT';
import { DataBoundary } from '../components/ui/DataBoundary';

export const Ontology: React.FC = () => {
  const t = useT();
  const queryClient = useQueryClient();

  const entitiesQuery = useQuery({
    queryKey: ['entity-types'],
    queryFn: entitiesApi.getEntityTypes,
  });
  const entities = useMemo(() => entitiesQuery.data ?? [], [entitiesQuery.data]);
  const isLoading = entitiesQuery.isLoading;

  const [selectedEntity, setSelectedEntity] = useState('');

  useEffect(() => {
    if (!selectedEntity && entities.length) setSelectedEntity(entities[0].id);
  }, [entities, selectedEntity]);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newColor, setNewColor] = useState('#3B82F6');

  const createMutation = useMutation({
    mutationFn: (data: Partial<EntityType>) => entitiesApi.createEntityType(data),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['entity-types'] });
      if (created?.id) setSelectedEntity(created.id);
      toast.success(created?.name || t('ontology.newEntityClass'));
    },
    onError: () => {
      toast.error(t('common.error'));
    },
  });

  const handleCreateEntity = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name: newName,
      description: newDescription,
      color: newColor,
      icon: '🔹',
      properties: [],
      relationships: [],
    });
    setShowCreateModal(false);
    setNewName('');
    setNewDescription('');
  };

  const selectedNode = entities.find(e => e.id === selectedEntity) || entities[0];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--chrome-text-white)]">{t('ontology.title')}</h1>
          <p className="text-[var(--chrome-text-400)] text-sm mt-1">{t('ontology.subtitle')}</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary px-4 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
        >
          <Plus size={16} />
          <span>{t('ontology.newEntityClass')}</span>
        </button>
      </div>

      <DataBoundary mode="banner" queries={[entitiesQuery]} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Classes */}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-[var(--chrome-text-400)] uppercase tracking-wider">{t('ontology.entityClasses')}</h4>
          {isLoading && (
            <div className="text-sm text-[var(--chrome-text-500)] p-4">{t('ontology.loadingOntology')}</div>
          )}
          {!isLoading && entities.length === 0 && (
            <div className="text-sm text-[var(--chrome-text-500)] p-4">{t('ontology.noEntityClasses')}</div>
          )}
          {entities.map(ent => (
            <button
              key={ent.id}
              onClick={() => setSelectedEntity(ent.id)}
              className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 ${
                selectedEntity === ent.id
                  ? 'bg-blue-600/10 border-blue-500/50 text-blue-400 shadow-lg'
                  : 'bg-[color-mix(in_srgb,var(--chrome-bg-900)_50%,transparent)] border-[var(--chrome-border-800)] text-[var(--chrome-text-300)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_40%,transparent)]'
              }`}
            >
              <div
                className="p-2 rounded-lg border flex items-center justify-center"
                style={{
                  color: ent.color,
                  borderColor: selectedEntity === ent.id ? 'rgba(59, 130, 246, 0.2)' : 'rgba(30, 41, 59, 0.8)',
                  backgroundColor: selectedEntity === ent.id ? 'rgba(59, 130, 246, 0.05)' : 'rgba(17, 24, 39, 0.8)'
                }}
              >
                <Layers size={18} />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-sm text-[var(--chrome-text-white)]">{ent.name}</h5>
                <p className="text-xs text-[var(--chrome-text-500)] line-clamp-2 leading-relaxed">{ent.description}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Right Side: Visual Graph & Properties */}
        <div className="lg:col-span-2 space-y-6">
          {/* Interactive SVG Diagram preview */}
          <div className="glass p-5 rounded-2xl border border-[var(--chrome-border-800)] relative h-48 flex items-center justify-center overflow-hidden">
            <div className="absolute top-3 left-4 text-xxs font-bold text-[var(--chrome-text-500)] uppercase tracking-wider">{t('ontology.mappingViewLabel')}</div>

            {/* Simple SVGs showing nodes and relationships, driven by the live entity classes */}
            <svg className="w-full h-full max-w-sm" viewBox="0 0 300 100">
              {entities.slice(0, 3).map((ent, idx) => {
                const cx = 60 + idx * 90;
                return (
                  <React.Fragment key={ent.id}>
                    {idx > 0 && (
                      <line x1={cx - 90} y1="50" x2={cx} y2="50" stroke="#475569" strokeWidth="2" strokeDasharray="3" />
                    )}
                    <circle cx={cx} cy="50" r="16" fill={ent.color} className="cursor-pointer" onClick={() => setSelectedEntity(ent.id)} />
                    <text x={cx} y="85" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="bold">{ent.name}</text>
                  </React.Fragment>
                );
              })}
            </svg>
          </div>

          {/* Properties Details */}
          {selectedNode && (
            <div className="glass p-6 rounded-2xl border border-[var(--chrome-border-800)] space-y-5">
              <div>
                <h3 className="text-lg font-bold text-[var(--chrome-text-white)] flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: selectedNode.color }} />
                  {selectedNode.name} {t('ontology.schemaDefinitionSuffix')}
                </h3>
                <p className="text-xs text-[var(--chrome-text-500)] mt-1">{selectedNode.description}</p>
              </div>

              {/* Properties Table */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-[var(--chrome-text-400)] uppercase tracking-wider">{t('ontology.properties')}</h4>
                <div className="bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] border border-[color-mix(in_srgb,var(--chrome-border-800)_60%,transparent)] rounded-xl overflow-hidden divide-y divide-gray-800/40">
                  {selectedNode.properties.length === 0 && (
                    <div className="p-3.5 text-xs text-[var(--chrome-text-500)]">{t('ontology.noPropertiesYet')}</div>
                  )}
                  {selectedNode.properties.map((prop, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3.5 text-xs">
                      <div>
                        <p className="font-semibold text-[var(--chrome-text-200)]">{prop.name}</p>
                        <p className="text-xxs text-[var(--chrome-text-500)] mt-0.5">{prop.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[var(--chrome-bg-800)] text-[var(--chrome-text-400)] text-xxs uppercase">{prop.type}</span>
                        {prop.required && (
                          <span className="px-2 py-0.5 rounded bg-red-500/10 text-[var(--accent-red-soft)] text-xxs font-bold">{t('ontology.required')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Semantic Relationships */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold text-[var(--chrome-text-400)] uppercase tracking-wider">{t('ontology.semanticConnections')}</h4>
                <div className="bg-[color-mix(in_srgb,var(--chrome-bg-950)_40%,transparent)] border border-[color-mix(in_srgb,var(--chrome-border-800)_60%,transparent)] rounded-xl overflow-hidden divide-y divide-gray-800/40">
                  {selectedNode.relationships.length === 0 && (
                    <div className="p-3.5 text-xs text-[var(--chrome-text-500)]">{t('ontology.noRelationshipsYet')}</div>
                  )}
                  {selectedNode.relationships.map((rel, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Link size={12} className="text-[var(--chrome-text-500)]" />
                        <span className="font-bold text-[var(--chrome-text-200)]">{rel.name}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-[var(--chrome-text-500)] uppercase text-xxs">{t('ontology.targetLabel')} {rel.targetType}</span>
                        <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-xxs font-semibold">{rel.cardinality}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Entity Class Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4">
          <div className="glass w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-[var(--chrome-border-800)]">
            <div className="p-6 border-b border-[var(--chrome-border-800)] bg-[color-mix(in_srgb,var(--chrome-bg-950)_50%,transparent)]">
              <h3 className="text-lg font-bold text-[var(--chrome-text-white)]">{t('ontology.modalTitle')}</h3>
              <p className="text-xs text-[var(--chrome-text-500)] mt-0.5">{t('ontology.modalSubtitle')}</p>
            </div>
            <form onSubmit={handleCreateEntity} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--chrome-text-400)] uppercase mb-1.5">{t('ontology.className')}</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-sm text-[var(--chrome-text-300)] focus:outline-none focus:border-blue-500"
                  placeholder={t('ontology.classNamePlaceholder')}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--chrome-text-400)] uppercase mb-1.5">{t('ontology.description')}</label>
                <input
                  type="text"
                  required
                  value={newDescription}
                  onChange={e => setNewDescription(e.target.value)}
                  className="w-full bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-3 py-2 text-sm text-[var(--chrome-text-300)] focus:outline-none focus:border-blue-500"
                  placeholder={t('ontology.descriptionPlaceholder')}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--chrome-text-400)] uppercase mb-1.5">{t('ontology.accentColor')}</label>
                <input
                  type="color"
                  value={newColor}
                  onChange={e => setNewColor(e.target.value)}
                  className="w-16 h-9 bg-[var(--chrome-bg-950)] border border-[var(--chrome-border-800)] rounded-xl px-1 py-1"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--chrome-border-800)]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-[var(--chrome-border-800)] rounded-xl text-sm font-semibold text-[var(--chrome-text-400)] hover:bg-[color-mix(in_srgb,var(--chrome-bg-800)_30%,transparent)] transition-all"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="btn-primary px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                >
                  {createMutation.isPending ? t('ontology.creating') : t('ontology.createEntityClass')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
