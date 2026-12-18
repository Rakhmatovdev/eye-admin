import { subDays, subMinutes } from 'date-fns';
import apiClient from './client';
import type {
  SecurityIncident,
  Vulnerability,
  BlocklistEntry,
  ThreatFeedItem,
  AttackMapNode,
  SecurityOverview,
  SecurityTrendPoint,
} from '../types';

const now = () => new Date();

const THREAT_FEED_TEMPLATES: Omit<ThreatFeedItem, 'id' | 'timestamp'>[] = [
  { indicator: '91.219.237.19', type: 'ip', severity: 'critical', source: 'Internal IDS', description: 'Credential stuffing burst detected against auth-service', tags: ['brute-force', 'auth'] },
  { indicator: 'malicious-c2.ru', type: 'domain', severity: 'high', source: 'AlienVault OTX', description: 'Domain associated with active C2 infrastructure', tags: ['c2', 'malware'] },
  { indicator: '45.155.205.87', type: 'ip', severity: 'critical', source: 'Suricata IDS', description: 'Ransomware staging host — mass file write pattern', tags: ['ransomware'] },
  { indicator: 'd41d8cd98f00b204e9800998ecf8427e', type: 'hash', severity: 'medium', source: 'VirusTotal', description: 'File hash matches known dropper sample', tags: ['malware', 'dropper'] },
  { indicator: '185.220.101.4', type: 'ip', severity: 'high', source: 'AbuseIPDB', description: 'Tor exit node with elevated abuse confidence score (98%)', tags: ['tor', 'brute-force'] },
  { indicator: 'evil-phish-login.uz', type: 'url', severity: 'high', source: 'Cloudflare WAF', description: 'Phishing kit serving a clone of the platform login page', tags: ['phishing'] },
  { indicator: '103.152.36.9', type: 'ip', severity: 'medium', source: 'Zeek NSM', description: 'Automated SQLi scanning tool signature (sqlmap UA)', tags: ['scanner', 'web'] },
  { indicator: 'ops-report@corp-secure-mail.cn', type: 'email', severity: 'medium', source: 'MISP Feed', description: 'Sender address linked to a business email compromise campaign', tags: ['bec', 'phishing'] },
  { indicator: '198.51.100.72', type: 'ip', severity: 'low', source: 'Internal IDS', description: 'Geo-velocity anomaly on active session token', tags: ['impossible-travel'] },
  { indicator: '77.83.36.10', type: 'ip', severity: 'low', source: 'Recorded Future', description: 'New ASN observed for existing user login, low reputation score', tags: ['anomaly'] },
  { indicator: '203.0.113.44', type: 'ip', severity: 'medium', source: 'Cloudflare WAF', description: 'Part of a distributed volumetric traffic spike against api-gateway', tags: ['ddos'] },
  { indicator: 'c3f5a1e9b2d4.exe', type: 'hash', severity: 'high', source: 'VirusTotal', description: 'Binary flagged by 41/70 engines — generic trojan heuristic', tags: ['malware'] },
  { indicator: '172.16.0.44', type: 'ip', severity: 'medium', source: 'Internal DLP', description: 'API key exceeded data export volume threshold', tags: ['exfiltration'] },
  { indicator: 'update-secure-portal.net', type: 'domain', severity: 'high', source: 'AlienVault OTX', description: 'Newly registered domain typosquatting internal portal name', tags: ['phishing', 'typosquat'] },
];

let feedCounter = 0;
export function generateThreatFeedItem(): ThreatFeedItem {
  const tpl = THREAT_FEED_TEMPLATES[Math.floor(Math.random() * THREAT_FEED_TEMPLATES.length)];
  feedCounter += 1;
  return {
    ...tpl,
    id: `live-${Date.now()}-${feedCounter}`,
    timestamp: new Date().toISOString(),
  };
}

export const THREAT_FEED_SEED: ThreatFeedItem[] = Array.from({ length: 8 }).map((_, i) => ({
  ...THREAT_FEED_TEMPLATES[i % THREAT_FEED_TEMPLATES.length],
  id: `seed-${i}`,
  timestamp: subMinutes(now(), i * 3 + 1).toISOString(),
}));

// ---------------------------------------------------------------------------
// Derived analytics — risk score, trend series, severity breakdown, map
// ---------------------------------------------------------------------------

const SEVERITY_COLOR: Record<string, string> = {
  critical: '#EF4444',
  high: '#F59E0B',
  medium: '#06B6D4',
  low: '#10B981',
};

const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 100,
  high: 60,
  medium: 25,
  low: 5,
};

function computeTrend(incidents: SecurityIncident[]): SecurityTrendPoint[] {
  const days: SecurityTrendPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = subDays(now(), i);
    const label = dayStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    days.push({ date: label, critical: 0, high: 0, medium: 0, low: 0 });
  }
  incidents.forEach((inc) => {
    const incDate = new Date(inc.timestamp);
    const diffDays = Math.floor((now().getTime() - incDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 6) return;
    const bucket = days[6 - diffDays];
    if (!bucket) return;
    const sev = inc.severity as 'critical' | 'high' | 'medium' | 'low';
    if (sev in bucket) bucket[sev] += 1;
  });
  return days;
}

export function computeOverview(
  incidents: SecurityIncident[],
  vulnerabilities: Vulnerability[],
  blocklist: BlocklistEntry[]
): SecurityOverview {
  const open = incidents.filter((i) => i.status !== 'resolved');
  const criticalOpen = open.filter((i) => i.severity === 'critical').length;
  const highOpen = open.filter((i) => i.severity === 'high').length;
  const resolvedRecent = incidents.filter((i) => i.status === 'resolved').length;
  const openVulnerabilities = vulnerabilities.filter((v) => v.status === 'open' || v.status === 'patching').length;
  const criticalVulns = vulnerabilities.filter((v) => v.severity === 'critical' && v.status !== 'resolved').length;

  const rawScore = 12 + criticalOpen * 16 + highOpen * 7 + openVulnerabilities * 3 + criticalVulns * 6;
  const riskScore = Math.max(4, Math.min(100, Math.round(rawScore)));
  const riskLevel: SecurityOverview['riskLevel'] = riskScore >= 70 ? 'critical' : riskScore >= 40 ? 'elevated' : 'nominal';

  const trend = computeTrend(incidents);
  const firstHalf = trend.slice(0, 3).reduce((sum, d) => sum + d.critical + d.high + d.medium + d.low, 0);
  const secondHalf = trend.slice(4).reduce((sum, d) => sum + d.critical + d.high + d.medium + d.low, 0);
  const riskTrend = firstHalf === 0 ? (secondHalf > 0 ? 100 : 0) : Math.round(((secondHalf - firstHalf) / firstHalf) * 100);

  const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
  open.forEach((i) => { bySeverity[i.severity] += 1; });
  const severityBreakdown = (['critical', 'high', 'medium', 'low'] as const)
    .map((sev) => ({ name: sev, value: bySeverity[sev], color: SEVERITY_COLOR[sev] }))
    .filter((s) => s.value > 0);

  return {
    riskScore,
    riskLevel,
    riskTrend,
    criticalOpen,
    highOpen,
    openIncidents: open.length,
    resolvedRecent,
    blockedCount: blocklist.length,
    openVulnerabilities,
    mttr: '3h 42m',
    trend,
    severityBreakdown: severityBreakdown.length ? severityBreakdown : [{ name: 'none', value: 1, color: '#334155' }],
  };
}

export function computeAttackMap(incidents: SecurityIncident[]): AttackMapNode[] {
  const groups = new Map<string, { count: number; severity: string }>();
  incidents.forEach((inc) => {
    if (!inc.sourceIp || inc.sourceIp === 'unknown') return;
    const existing = groups.get(inc.sourceIp);
    if (existing) {
      existing.count += 1;
      if (SEVERITY_WEIGHT[inc.severity] > SEVERITY_WEIGHT[existing.severity]) {
        existing.severity = inc.severity;
      }
    } else {
      groups.set(inc.sourceIp, { count: 1, severity: inc.severity });
    }
  });

  return Array.from(groups.entries())
    .map(([ip, v]) => ({
      id: ip,
      label: ip,
      kind: (ip.startsWith('10.') || ip.startsWith('172.16.') ? 'asset' : 'ip') as AttackMapNode['kind'],
      incidentCount: v.count,
      severity: v.severity as AttackMapNode['severity'],
    }))
    .sort((a, b) => b.incidentCount - a.incidentCount)
    .slice(0, 9);
}

export const severityColor = (severity: string) => SEVERITY_COLOR[severity] ?? '#64748B';

// ---------------------------------------------------------------------------
// Public API — real backend calls when reachable, seeded demo data otherwise
// ---------------------------------------------------------------------------

// --- backend <-> UI mappers -------------------------------------------------

interface BackendIncident {
  id: string; type: string; severity: string; status: string;
  title: string; description: string; source_ip: string;
  affected_assets: string[] | null; tlp: string; assignee?: string | null; timestamp: string;
}
interface BackendVuln {
  id: string; cve_id?: string | null; title: string; severity: string; cvss_score: number;
  status: string; affected_asset: string; component: string; description: string;
  remediation: string; discovered_at: string;
}
interface BackendBlocklist {
  id: string; value: string; type: string; reason: string; hit_count: number;
  added_by: string; expires_at?: string | null; created_at: string;
}

function mapIncident(i: BackendIncident): SecurityIncident {
  return {
    id: i.id,
    title: i.title,
    type: i.type as SecurityIncident['type'],
    severity: i.severity as SecurityIncident['severity'],
    status: i.status as SecurityIncident['status'],
    timestamp: i.timestamp,
    sourceIp: i.source_ip,
    affectedAssets: i.affected_assets ?? [],
    description: i.description,
    assignee: i.assignee ?? undefined,
    tlp: (i.tlp as SecurityIncident['tlp']) ?? 'AMBER',
  };
}
function mapVuln(v: BackendVuln): Vulnerability {
  return {
    id: v.id,
    cveId: v.cve_id ?? undefined,
    title: v.title,
    severity: v.severity as Vulnerability['severity'],
    cvssScore: v.cvss_score,
    status: v.status as Vulnerability['status'],
    affectedAsset: v.affected_asset,
    component: v.component,
    discoveredAt: v.discovered_at,
    description: v.description,
    remediation: v.remediation,
  };
}
function mapBlocklist(b: BackendBlocklist): BlocklistEntry {
  return {
    id: b.id,
    value: b.value,
    type: b.type as BlocklistEntry['type'],
    reason: b.reason,
    addedBy: b.added_by,
    addedAt: b.created_at,
    expiresAt: b.expires_at ?? undefined,
    hitCount: b.hit_count,
  };
}

async function unwrap<T>(p: Promise<{ data: { data: T } }>): Promise<T> {
  return (await p).data.data;
}

// Fetch helpers return authoritative server state. Empty and unavailable are
// intentionally different: callers use the rejected promise to show an error.
async function fetchIncidents(): Promise<SecurityIncident[]> {
  const data = await unwrap<BackendIncident[]>(apiClient.get('/v1/security/incidents'));
  return (data ?? []).map(mapIncident);
}
async function fetchVulnerabilities(): Promise<Vulnerability[]> {
  const data = await unwrap<BackendVuln[]>(apiClient.get('/v1/security/vulnerabilities'));
  return (data ?? []).map(mapVuln);
}
async function fetchBlocklist(): Promise<BlocklistEntry[]> {
  const data = await unwrap<BackendBlocklist[]>(apiClient.get('/v1/security/blocklist'));
  return (data ?? []).map(mapBlocklist);
}

export const securityApi = {
  async getOverview(): Promise<SecurityOverview> {
    const [incidents, vulns, blocklist] = await Promise.all([
      fetchIncidents(),
      fetchVulnerabilities(),
      fetchBlocklist(),
    ]);
    return computeOverview(incidents, vulns, blocklist);
  },

  async listIncidents(): Promise<SecurityIncident[]> {
    const incidents = await fetchIncidents();
    return incidents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },

  async resolveIncident(id: string): Promise<void> {
    await apiClient.post(`/v1/security/incidents/${encodeURIComponent(id)}/resolve`);
  },

  async updateIncidentStatus(id: string, status: SecurityIncident['status']): Promise<void> {
    await apiClient.patch(`/v1/security/incidents/${encodeURIComponent(id)}/status`, { status });
  },

  async assignIncident(id: string, assignee: string): Promise<void> {
    await apiClient.post(`/v1/security/incidents/${encodeURIComponent(id)}/assign`, { assignee });
  },

  async listVulnerabilities(): Promise<Vulnerability[]> {
    const vulns = await fetchVulnerabilities();
    return vulns.sort((a, b) => b.cvssScore - a.cvssScore);
  },

  async updateVulnerabilityStatus(id: string, status: Vulnerability['status']): Promise<Vulnerability> {
    const data = await unwrap<BackendVuln>(apiClient.patch(`/v1/security/vulnerabilities/${encodeURIComponent(id)}`, { status }));
    return mapVuln(data);
  },

  async listBlocklist(): Promise<BlocklistEntry[]> {
    const blocklist = await fetchBlocklist();
    return blocklist.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
  },

  async addToBlocklist(value: string, type: BlocklistEntry['type'], reason: string): Promise<BlocklistEntry> {
    const data = await unwrap<BackendBlocklist>(
      apiClient.post('/v1/security/blocklist', { value, type, reason: reason || 'Manually added by administrator' })
    );
    return mapBlocklist(data);
  },

  async removeFromBlocklist(id: string): Promise<void> {
    await apiClient.delete(`/v1/security/blocklist/${encodeURIComponent(id)}`);
  },

  async getAttackMap(): Promise<AttackMapNode[]> {
    const incidents = await fetchIncidents();
    return computeAttackMap(incidents);
  },
};
