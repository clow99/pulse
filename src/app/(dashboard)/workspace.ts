import { cache } from 'react';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth-guard';
import { prisma } from '@/lib/prisma';
import type { SessionUser } from '@/types';

// Resolve the same membership once for the shell and server-rendered workspace pages.
export const getWorkspace = cache(async () => {
  const session = await requireAuth();
  const user = session.user as SessionUser;
  const memberships = await prisma.orgMembership.findMany({
    where: { userId: user.id },
    select: { orgId: true, role: true, org: { select: { name: true, dailyBriefEnabled: true } } },
    orderBy: { orgId: 'asc' },
  });
  const membership = memberships.find((item) => item.orgId === user.activeOrgId) ?? memberships[0];
  if (!membership) redirect('/onboarding');
  return { ...membership, canManage: membership.role === 'owner' || membership.role === 'admin' };
});
