import apiClient from './client';

export type ImportAction = 'create' | 'merge' | 'skip';
export interface ImportMapping { columns: string[]; default_type: string; default_classification: string }
export interface ImportInspection { columns: { index: number; name: string; target: string }[]; sample_rows: string[][]; total_rows: number; sheets: string[]; sheet: string; errors: string[] }
export interface ImportProfile { id: string; name: string; headers: string[]; mapping: ImportMapping; created_at: string }

export interface ImportEntityRow {
  index: number;
  type: string;
  classification: string;
  source_id?: string;
  properties: Record<string, unknown>;
}

export interface ImportMatch {
  entity_id: string;
  label: string;
}

export interface ImportPreviewRow extends ImportEntityRow {
  match?: ImportMatch;
}

export interface ImportRelationshipRow {
  from_index?: number;
  to_index?: number;
  from_entity_id?: string;
  to_entity_id?: string;
  type: string;
  properties?: Record<string, unknown>;
}

export interface ImportPreviewResult {
  entities: ImportPreviewRow[];
  relationships: ImportRelationshipRow[];
  errors?: string[];
}

export interface ImportCommitEntity extends ImportEntityRow {
  action: ImportAction;
  match_entity_id?: string;
}

export interface ImportCommitRequest {
  entities: ImportCommitEntity[];
  relationships: ImportRelationshipRow[];
}

export interface ImportCommitResult {
  created: number;
  merged: number;
  skipped: number;
  relationships_created: number;
  errors?: string[];
}

export interface BackgroundJob {
  id: string; kind: 'import' | 'export'; status: 'queued' | 'running' | 'cancel_requested' | 'completed' | 'completed_with_errors' | 'failed' | 'canceled' | 'canceled_partial' | 'interrupted'; progress: number; total: number;
  result?: ImportCommitResult; error?: string; truncated?: boolean;
  created_at: string; completed_at?: string; expires_at?: string; artifact_expired?: boolean; download_available: boolean;
}
export const isActiveJob = (job?: BackgroundJob | null): boolean => !!job && ['queued', 'running', 'cancel_requested'].includes(job.status);

export const importApi = {
  profiles: async (): Promise<ImportProfile[]> => (await apiClient.get('/v1/entities/import/profiles')).data.data,
  saveProfile: async (body: Pick<ImportProfile,'name'|'headers'|'mapping'>): Promise<ImportProfile> => (await apiClient.post('/v1/entities/import/profiles',body)).data.data,
  deleteProfile: async (id: string): Promise<void> => {await apiClient.delete(`/v1/entities/import/profiles/${encodeURIComponent(id)}`);},
  inspect: async (file: File, sheet = ''): Promise<ImportInspection> => {
    const form = new FormData(); form.append('file', file); form.append('sheet', sheet);
    return (await apiClient.post('/v1/entities/import/inspect', form, { headers: { 'Content-Type': undefined } })).data.data;
  },
  preview: async (file: File, mapping?: ImportMapping, sheet = ''): Promise<ImportPreviewResult> => {
    // `apiClient`'s default Content-Type is "application/json" — axios 1.x
    // only skips its FormData-to-JSON transform when the resolved
    // Content-Type is NOT application/json; it does not clear a JSON
    // Content-Type just because the body happens to be FormData (see
    // node_modules/axios/lib/defaults/index.js transformRequest). Left as
    // the default, axios silently serializes this FormData into a JSON
    // string instead of sending it as multipart, and the backend sees no
    // "file" field at all (found by actually driving the equivalent
    // frontend/ upload through a real browser — frontend/e2e/attachments.spec.ts —
    // not just curl, which bypasses this axios codepath entirely; this
    // file has the identical bug and was never verified past curl either).
    // Setting Content-Type to undefined here overrides the instance
    // default for just this request, so axios leaves the FormData
    // untouched and the browser sets its own multipart boundary header.
    const form = new FormData();
    form.append('file', file);
    if (mapping) form.append('mapping', JSON.stringify(mapping));
    if (sheet) form.append('sheet', sheet);
    const res = await apiClient.post('/v1/entities/import/preview', form, {
      headers: { 'Content-Type': undefined },
    });
    return res.data.data;
  },

  submit: async (req: ImportCommitRequest, key: string): Promise<BackgroundJob> => (await apiClient.post('/v1/entities/import/jobs', req, { headers: { 'Idempotency-Key': key } })).data.data,
  export: async (key: string): Promise<BackgroundJob> => (await apiClient.post('/v1/entities/export/jobs', {}, { headers: { 'Idempotency-Key': key } })).data.data,
  jobs: async (): Promise<BackgroundJob[]> => (await apiClient.get('/v1/jobs')).data.data,
  job: async (id: string): Promise<BackgroundJob> => (await apiClient.get(`/v1/jobs/${id}`)).data.data,
  cancel: async (id: string): Promise<void> => { await apiClient.post(`/v1/jobs/${id}/cancel`); },
  download: async (id: string): Promise<Blob> => (await apiClient.get(`/v1/jobs/${id}/download`, { responseType: 'blob' })).data,
};
