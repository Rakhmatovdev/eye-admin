import apiClient from './client';
export interface Connector {id:string;name:string;kind:'api'|'webhook';url?:string;enabled:boolean;default_classification:string;auth_configured:boolean;created_at:string;interval_minutes?:number;next_run_at?:string;last_success_at?:string;last_sync_error?:string;sync_attempts?:number;pending_job_id?:string}
export interface IntegrationRun {id:string;event_id:string;status:string;error?:string;job_id?:string;progress:number;total:number;created_at:string}
export interface ConnectorInput {name:string;kind:'api'|'webhook';url:string;bearer_token:string;default_classification:string;enabled:boolean}
export interface GatewayTemplate {id:string;name:string;agency:string;category:string;protocol:string;default_classification:string;identifier_types:string[];description:string}
export interface GatewayTransformResult {gateway_id:string;agency:string;mode:string;entities:{index:number;type:string;classification:string;source_id?:string;properties:Record<string,unknown>}[];relationships:{from_index?:number;to_index?:number;type:string;properties?:Record<string,unknown>}[];normalized_identifiers:Record<string,string>}
export interface GatewayIngestResult {gateway_id:string;agency:string;created_entities:number;merged_entities:number;created_relationships:number;entity_ids:string[];case_linked:boolean}
export const integrationsApi={
 schedule:async(id:string,interval_minutes:number):Promise<Connector>=>(await apiClient.put(`/v1/integrations/${encodeURIComponent(id)}/schedule`,{interval_minutes})).data.data,
 list:async():Promise<Connector[]> =>(await apiClient.get('/v1/integrations')).data.data,
 create:async(body:ConnectorInput):Promise<{connector:Connector;webhook_token:string}> =>(await apiClient.post('/v1/integrations',body)).data.data,
 enable:async(id:string,enabled:boolean):Promise<Connector> =>(await apiClient.patch(`/v1/integrations/${encodeURIComponent(id)}`,{enabled})).data.data,
 rotate:async(id:string):Promise<{webhook_token:string}> =>(await apiClient.post(`/v1/integrations/${encodeURIComponent(id)}/rotate-token`)).data.data,
 sync:async(id:string,key:string):Promise<IntegrationRun> =>(await apiClient.post(`/v1/integrations/${encodeURIComponent(id)}/sync`,undefined,{headers:{'Idempotency-Key':key},timeout:45000})).data.data,
 runs:async(id:string):Promise<IntegrationRun[]> =>(await apiClient.get(`/v1/integrations/${encodeURIComponent(id)}/runs`)).data.data,
 gateways:async():Promise<GatewayTemplate[]> =>(await apiClient.get('/v1/integrations/gateways')).data.data,
 previewGateway:async(gateway_id:string,query:string):Promise<GatewayTransformResult> =>(await apiClient.post('/v1/integrations/gateways/preview',{gateway_id,query})).data.data,
 ingestGateway:async(gateway_id:string,query:string,case_id?:string):Promise<GatewayIngestResult> =>(await apiClient.post('/v1/integrations/gateways/ingest',{gateway_id,query,case_id:case_id||undefined})).data.data,
};
