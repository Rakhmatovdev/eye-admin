import client from './client';
export interface BackupSettings{interval_hours:number;retention_days:number;next_at?:string;key_configured:boolean}
export interface OperationJob{id:string;kind:'backup'|'verify';status:string;created_at:string;completed_at?:string;backup_id?:string;request_id?:string;error?:string;sha256?:string;size:number;documents:number;collections:number;verified_at?:string}
export interface Trace{id:string;parent_id?:string;method:string;route:string;status:number;duration_ms:number;at:string;truncated:boolean;spans:{component:string;operation:string;duration_ms:number;failed:boolean}[]}
export interface SourceHealth{id:string;name:string;kind:string;enabled:boolean;state:string;last_attempt?:string;last_success?:string;delay_minutes:number;rejected_rows:number;latest_job_id?:string;issue?:string}
export interface ServiceLevel{window_minutes:number;requests:number;p95_ms:number;error_percent:number;target_p95_ms:number;target_error_percent:number;state:string;dropped_traces:number}
export interface Evaluation{at:string;mode:string;passed:boolean;results:{name:string;passed:boolean;detail:string}[]}
async function get<T>(path:string):Promise<T>{return (await client.get('/v1/operations/'+path)).data.data;}
export const operationsApi={
 lastEvaluation:()=>get<Evaluation|null>("ai-evaluation"),
 readiness:()=>get<{version:string;schema_version:number;backup_configured:boolean;last_verified?:string;contract_passed:boolean;ready:boolean}>("readiness"),
 settings:()=>get<BackupSettings>('settings'),jobs:()=>get<OperationJob[]>('backups'),sources:()=>get<SourceHealth[]>('sources'),slo:()=>get<ServiceLevel>('service-level'),
 traces:(id:string)=>get<Trace[]>('traces?request_id='+encodeURIComponent(id)),
 save:async(settings:Pick<BackupSettings,'interval_hours'|'retention_days'>):Promise<BackupSettings>=>(await client.put('/v1/operations/settings',settings)).data.data,
 backup:async():Promise<OperationJob>=>(await client.post('/v1/operations/backups')).data.data,
 verify:async(id:string):Promise<OperationJob>=>(await client.post(`/v1/operations/backups/${encodeURIComponent(id)}/verify`)).data.data,
 download:async(id:string):Promise<Blob>=>(await client.get(`/v1/operations/backups/${encodeURIComponent(id)}/download`,{responseType:'blob',timeout:120000})).data,
 evaluate:async(live:boolean):Promise<Evaluation>=>(await client.post('/v1/operations/ai-evaluation',{live},{timeout:100000})).data.data,
};
