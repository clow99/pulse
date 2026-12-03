import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth-guard';
import { prisma } from '@/lib/prisma';
import type { SessionUser } from '@/types';
import { PortfolioView } from './PortfolioView';

export default async function PortfolioPage() {
  const session = await requireAuth();
  const user = session.user as SessionUser;
  const memberships = await prisma.orgMembership.findMany({
    where: { userId: user.id },
    select: { orgId: true, role: true, org: { select: { name: true, dailyBriefEnabled: true } } },
  });
  const membership = memberships.find((item) => item.orgId === user.activeOrgId) ?? memberships[0];
  if (!membership) redirect('/onboarding');
  const [projects, brief] = await Promise.all([
    prisma.project.findMany({
      where: { orgId: membership.orgId, active: true },
      select: {
        id: true, name: true,
        environments: {
          select: {
            services: {
              select: {
                sites: { select: { id: true } },
                monitors: {
                  select: {
                    enabled: true,
                    checks: { orderBy: { checkedAt: 'desc' }, take: 1, select: { isUp: true } },
                    incidents: { where: { status: 'open' }, select: { id: true } },
                  },
                },
              },
            },
          },
        },
        deployments: { orderBy: { deployedAt: 'desc' }, take: 1, select: { version: true, commitSha: true, source: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.dailyBrief.findFirst({ where: { orgId: membership.orgId }, orderBy: { localDate: 'desc' }, select: { localDate: true, summary: true } }),
  ]);

  return (
    <PortfolioView
      projects={projects}
      orgName={membership.org.name}
      canManage={membership.role === 'owner' || membership.role === 'admin'}
      briefEnabled={membership.org.dailyBriefEnabled}
      brief={brief}
    />
  );
}
