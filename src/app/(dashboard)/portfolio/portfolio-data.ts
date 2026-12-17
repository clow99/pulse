import type { MonitorCheck } from '@/lib/monitor-history';
import { projectMonitoringState, type MonitorResult } from './monitoring-state';

interface Site {
  id: string;
  domain: string;
  name: string;
  active: boolean;
  _count: { pageviews: number };
}

interface Service {
  sites: Site[];
  monitors: (MonitorResult & { checks: MonitorCheck[] })[];
}

export function summarizeProject(project: {
  id: string;
  name: string;
  environments: { services: Service[] }[];
  deployments: { version: string | null; commitSha: string | null; source: string; status: string }[];
}) {
  const services = project.environments.flatMap((environment) => environment.services);
  const sites = services.flatMap((service) => service.sites);
  const active = sites.filter((site) => site.active);
  const monitors = services.flatMap((service) => service.monitors);
  const enabled = monitors.filter((monitor) => monitor.enabled);
  const recent = enabled.flatMap((monitor) => monitor.checks)
    .sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime()).slice(0, 24);
  const latest = recent[0];
  const release = project.deployments[0];
  return {
    id: project.id,
    name: project.name,
    health: projectMonitoringState(services),
    // Multiple sites may share a service. Never silently route to the first one.
    siteId: active.length === 1 ? active[0].id : null,
    domain: active[0]?.domain ?? sites[0]?.domain,
    domains: sites.map((site) => site.domain),
    names: sites.map((site) => site.name),
    activeSites: active.length,
    views: sites.reduce((n, site) => n + site._count.pageviews, 0),
    services: services.length,
    monitors: monitors.length,
    enabled: enabled.length,
    incidents: monitors.reduce((n, monitor) => n + monitor.incidents.length, 0),
    checks: recent.map(({ isUp, responseTime }) => ({ isUp, responseTime })),
    lastChecked: latest?.checkedAt.getTime() ?? null,
    responseTime: latest?.responseTime ?? null,
    release: release ? { name: release.version || release.commitSha?.slice(0, 8) || release.source, status: release.status } : null,
  };
}

export type ProjectRow = ReturnType<typeof summarizeProject>;
export type HealthTone = ProjectRow['health']['tone'];
const priority = { alert: 0, pending: 1, neutral: 2, healthy: 3 };

export function matchingProjects(rows: ProjectRow[], search: string, tone: HealthTone | 'all') {
  const query = search.trim().toLowerCase();
  return rows.filter((row) => (tone === 'all' || row.health.tone === tone)
    && [row.name, ...row.names, ...row.domains].some((value) => value.toLowerCase().includes(query)))
    .sort((a, b) => priority[a.health.tone] - priority[b.health.tone] || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}
