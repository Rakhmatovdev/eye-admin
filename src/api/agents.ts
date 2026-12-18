import type { Agent, AgentCommand, AgentStatus, AgentType } from '../types';
import apiClient from './client';

// --- backend <-> UI mapping -------------------------------------------------

interface BackendAgent {
  id: string;
  name: string;
  status: string;
  version: string;
  last_heartbeat?: string | null;
  public_key: string;
  created_at: string;
}

interface BackendAgentCommand {
  id: string;
  agent_id: string;
  command: string;
  status: string;
  issued_by: string;
  created_at: string;
  updated_at: string;
}

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

function mapBackendStatus(s: string): AgentStatus {
  if (s === 'online' || s === 'offline' || s === 'degraded' || s === 'updating' || s === 'error') return s;
  return 'offline';
}

function guessType(name: string): AgentType {
  const n = name.toLowerCase();
  if (n.includes('sensor')) return 'sensor';
  if (n.includes('relay')) return 'relay';
  if (n.includes('gateway')) return 'gateway';
  if (n.includes('analy')) return 'analyzer';
  return 'collector';
}

function mapAgent(a: BackendAgent): Agent {
  return {
    id: a.id,
    name: a.name,
    type: guessType(a.name),
    status: mapBackendStatus(a.status),
    version: a.version || '—',
    lastHeartbeat: a.last_heartbeat ?? a.created_at,
    location: '—',
    country: '—',
    ip: a.public_key ? `${a.public_key.slice(0, 12)}…` : '—',
    platform: 'Remote Agent',
    cpuUsage: 0,
    memUsage: 0,
    dataCollected: 0,
    tasksCompleted: 0,
    uptime: a.status === 'online' ? 100 : 0,
    lat: 0,
    lng: 0,
  };
}

function mapCommandStatus(s: string): AgentCommand['status'] {
  if (s === 'executed') return 'completed';
  if (s === 'failed') return 'failed';
  if (s === 'running') return 'running';
  return 'pending';
}

function mapAgentCommand(c: BackendAgentCommand): AgentCommand {
  return {
    id: c.id,
    agentId: c.agent_id,
    command: c.command,
    status: mapCommandStatus(c.status),
    issuedAt: c.created_at,
    completedAt: c.status === 'executed' || c.status === 'failed' ? c.updated_at : undefined,
    issuedBy: c.issued_by,
  };
}

export const agentsApi = {
  getAgents: async (): Promise<Agent[]> => {
    const data = await unwrap<BackendAgent[] | null>(apiClient.get('/v1/agents'));
    return (data ?? []).map(mapAgent);
  },

  getAgent: async (id: string): Promise<Agent> => {
    const data = await unwrap<BackendAgent>(apiClient.get(`/v1/agents/${encodeURIComponent(id)}`));
    return mapAgent(data);
  },

  sendCommand: async (agentId: string, command: string): Promise<AgentCommand> => {
    const data = await unwrap<BackendAgentCommand>(
      apiClient.post(`/v1/agents/${encodeURIComponent(agentId)}/command`, { command })
    );
    return mapAgentCommand(data);
  },

  getCommands: async (agentId: string): Promise<AgentCommand[]> => {
    const data = await unwrap<BackendAgentCommand[] | null>(
      apiClient.get(`/v1/agents/${encodeURIComponent(agentId)}/commands`)
    );
    return (data ?? []).map(mapAgentCommand);
  },
};
