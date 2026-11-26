import apiClient from './client';

export interface QualityOverview {
  checked_at: string;
  stale_after_days: number;
  stale_entities: number;
  orphan_relationships: number;
  unsourced_relationships: number;
  unhashed_attachments: number;
  duplicate_groups_truncated: boolean;
  total_entities: number;
  missing_identity: number;
  missing_source: number;
  missing_classification: number;
  duplicate_groups: { type: string; key: string; count: number; entity_ids: string[] }[];
}
export interface EntityMergeHistory { id: string; winner_entity_id: string; loser_entity_id: string; reason: string; actor_id: string; created_at: string; undone_at?: string; undone_by?: string; undo_reason?: string }

export interface MergeEntity {id:string;type:string;classification:string;source_id:string;updated_at:string;properties:Record<string,unknown>}
export const qualityApi = {
  async entity(id:string):Promise<MergeEntity> {return (await apiClient.get('/v1/entities/'+encodeURIComponent(id))).data.data;},
  async getOverview(): Promise<QualityOverview> {
    const response = await apiClient.get('/v1/entities/quality');
    return response.data.data;
  },
  async getMergeHistory(): Promise<EntityMergeHistory[]> {
    const response = await apiClient.get('/v1/entity-merges', { params: { limit: 50 } });
    return response.data.data ?? [];
  },
  async merge(winnerId: string, loserId: string, reason: string, winnerUpdatedAt?:string, loserUpdatedAt?:string): Promise<{ merge_id: string }> {
    const response = await apiClient.post(`/v1/entities/${encodeURIComponent(winnerId)}/merge`, { loser_entity_id: loserId, reason, confirm: true, expected_winner_updated_at:winnerUpdatedAt,expected_loser_updated_at:loserUpdatedAt });
    return response.data.data;
  },
  async undoMerge(id: string, reason: string): Promise<void> {
    await apiClient.post(`/v1/entity-merges/${encodeURIComponent(id)}/undo`, { reason });
  },
};
