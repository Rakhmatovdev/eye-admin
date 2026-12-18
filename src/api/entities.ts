import type { EntityType } from '../types';
import apiClient from './client';

export const entitiesApi = {
  getEntityTypes: async (): Promise<EntityType[]> => {
    const res = await apiClient.get('/v1/entities/types');
    return res.data?.data ?? [];
  },

  getEntityType: async (id: string): Promise<EntityType> => {
    const res = await apiClient.get(`/v1/entities/types/${encodeURIComponent(id)}`);
    if (!res.data?.data) throw new Error('Entity type not found');
    return res.data.data;
  },

  createEntityType: async (data: Partial<EntityType>): Promise<EntityType> => {
    const res = await apiClient.post('/v1/entities/types', data);
    return res.data?.data;
  },

  updateEntityType: async (id: string, data: Partial<EntityType>): Promise<EntityType> => {
    const res = await apiClient.put(`/v1/entities/types/${encodeURIComponent(id)}`, data);
    return res.data?.data;
  },
};
