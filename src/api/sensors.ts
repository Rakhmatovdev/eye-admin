import apiClient from './client';

// Surveillance sensor network — admin CRUD + detections. Backend shapes are
// used directly (snake_case). Failed reads propagate to the caller.

export interface Sensor {
  id: string;
  name: string;
  type: string;
  status: string;
  lat: number;
  lng: number;
  area: string;
  coverage_radius: number;
  resolution: string;
  classification: string;
  feed_url: string;
  last_heartbeat: string;
}

export interface Detection {
  id: string;
  sensor_id: string;
  sensor_name: string;
  entity_id: string;
  entity_name: string;
  kind: string;
  confidence: number;
  area: string;
  timestamp: string;
}

export interface SensorStats {
  total: number;
  online: number;
  degraded: number;
  offline: number;
  detections_24h: number;
  identified_hits: number;
}

export type SensorInput = Pick<
  Sensor,
  'name' | 'type' | 'status' | 'lat' | 'lng' | 'area' | 'coverage_radius' | 'resolution' | 'classification'
>;

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

export const sensorsApi = {
  list: async (): Promise<Sensor[]> => {
    return (await unwrap<Sensor[] | null>(apiClient.get('/v1/sensors'))) ?? [];
  },
  detections: async (): Promise<Detection[]> => {
    return (await unwrap<Detection[] | null>(apiClient.get('/v1/sensors/detections', { params: { limit: 50 } }))) ?? [];
  },
  stats: async (): Promise<SensorStats> => {
    return unwrap<SensorStats>(apiClient.get('/v1/sensors/stats'));
  },
  create: async (input: SensorInput): Promise<Sensor> =>
    unwrap<Sensor>(apiClient.post('/v1/sensors', input)),
  update: async (id: string, input: SensorInput): Promise<Sensor> =>
    unwrap<Sensor>(apiClient.put(`/v1/sensors/${id}`, input)),
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/v1/sensors/${id}`);
  },
};
