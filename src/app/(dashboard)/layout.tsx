import { prisma } from '@/lib/prisma';
import { pageCountPaths } from '@/lib/page-counts';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import { Providers } from '../providers';
import { getWorkspace } from './workspace';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { orgId, org, role } = await getWorkspace();
  const sites = await prisma.site.findMany({
    where: { orgId, active: true },
    select: { id: true, name: true, domain: true, collectWebVitals: true },
    orderBy: [{ createdAt: 'asc' }, { domain: 'asc' }],
  });
  const dashboardSites = sites.map(site => ({
    ...site, countedPaths: pageCountPaths(orgId, site.domain)?.length,
  }));

  return (
    <Providers>
      <DashboardShell key={orgId} orgId={orgId} orgName={org.name} sites={dashboardSites} role={role}>
        {children}
      </DashboardShell>
    </Providers>
  );
}
