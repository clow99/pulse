import { prisma } from '@/lib/prisma';
import { pageCountPaths } from '@/lib/page-counts';
import { siteMonitors, siteServiceSelect } from '@/lib/site-monitors';
import { getWorkspace } from '../../workspace';
import { SiteDirectory } from './SiteDirectory';

export const metadata = { title: 'Sites' };

export default async function SitesPage() {
  const { orgId, role } = await getWorkspace();
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const sites = await prisma.site.findMany({
    where: { orgId },
    select: {
      id: true, name: true, domain: true, createdAt: true, active: true, collectWebVitals: true,
      service: { select: { ...siteServiceSelect, environment: { select: { projectId: true } } } },
      _count: { select: { pageviews: { where: { timestamp: { gte: since, lte: now } } } } },
    },
    orderBy: { domain: 'asc' },
  });

  return (
    <SiteDirectory orgId={orgId} role={role} sites={sites.map((site) => ({
      id: site.id, name: site.name, domain: site.domain, active: site.active,
      countedPaths: pageCountPaths(orgId, site.domain)?.length,
      createdAt: site.createdAt.toISOString(), collectWebVitals: site.collectWebVitals,
      pageviewCount: site._count.pageviews, monitors: siteMonitors(site),
      projectId: site.service?.environment.projectId ?? null,
    }))} />
  );
}
