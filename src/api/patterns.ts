import apiClient from './client';

// AI-detected relationship/behavior patterns — computed on request by the
// backend (no caching contract), so `list()` is also used as the "refresh"
// action. Falls back to demo data if the API is unreachable.

export type PatternType = 'co_location' | 'hub_entity' | 'threat_correlation' | 'burst_activity' | 'statistical_outlier';

export interface Pattern {
  id: string;
  type: PatternType;
  score: number;
  title: string;
  description: string;
  entity_ids: string[];
  evidence: string[];
  detected_at: string;
}

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

export const patternsApi = {
  list: async (): Promise<Pattern[]> => {
    const data = await unwrap<{ patterns: Pattern[] } | null>(apiClient.get('/v1/analytics/patterns'));
    return data?.patterns ?? [];
  },
};
