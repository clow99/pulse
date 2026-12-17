import { prisma } from '@/lib/prisma';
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
  return (
    <Providers>
      <DashboardShell key={orgId} orgId={orgId} orgName={org.name} sites={sites} role={role}>
        {children}
      </DashboardShell>
    </Providers>
  );
}
