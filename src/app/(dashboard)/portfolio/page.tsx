import { getWorkspace } from '../workspace';
import { loadMonitorHistory, monitorSummarySelect, withHistory } from '@/lib/monitor-history';
import { prisma } from '@/lib/prisma';
import { summarizeProject } from './portfolio-data';
import { PortfolioView } from './PortfolioView';

export const metadata = { title: 'Portfolio' };

export default async function PortfolioPage() {
  const membership = await getWorkspace();

  const now = new Date();
  const since = new Date(now.getTime() - 86_400_000);
  const [projects, brief] = await Promise.all([
    prisma.project.findMany({
      where: { orgId: membership.orgId, active: true },
      select: {
        id: true, name: true,
        environments: {
          select: {
            services: {
              select: {
                sites: {
                  where: { orgId: membership.orgId },
                  orderBy: { domain: 'asc' },
                  select: {
                    id: true, name: true, domain: true, active: true,
                    _count: { select: { pageviews: { where: { timestamp: { gte: since, lte: now } } } } },
                  },
                },
                monitors: { select: monitorSummarySelect },
              },
            },
          },
        },
        deployments: { orderBy: { deployedAt: 'desc' }, take: 1, select: { version: true, commitSha: true, source: true, status: true } },
      },
    }),
    prisma.dailyBrief.findFirst({
      where: { orgId: membership.orgId }, orderBy: { localDate: 'desc' },
      select: { localDate: true, summary: true, evidence: true },
    }),
  ]);
  const monitorIds = projects.flatMap((project) => project.environments.flatMap((environment) =>
    environment.services.flatMap((service) => service.monitors.filter((m) => m.enabled).map((m) => m.id))));
  const history = await loadMonitorHistory(monitorIds);
  const rows = projects.map((project) => summarizeProject({
    ...project,
    environments: project.environments.map((environment) => ({
      services: environment.services.map((service) => ({
        ...service,
        monitors: service.monitors.map((monitor) => withHistory(monitor, history, now)),
      })),
    })),
  }));
  return (
    <PortfolioView
      rows={rows}
      asOf={now.getTime()}
      orgName={membership.org.name}
      canManage={membership.canManage}
      briefEnabled={membership.org.dailyBriefEnabled}
      brief={brief}
    />
  );
}
