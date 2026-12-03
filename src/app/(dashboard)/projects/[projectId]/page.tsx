import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { verifyProjectAccess } from '@/lib/project-access';
import { ProjectDetailView } from './ProjectDetailView';

interface Props { params: Promise<{ projectId: string }> }

export default async function ProjectPage({ params }: Props) {
  const session = await auth();
  const { projectId } = await params;
  if (!session?.user?.id) notFound();
  const access = await verifyProjectAccess(session.user.id, projectId);
  if (!access) notFound();

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      name: true,
      description: true,
      environments: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true, name: true,
          services: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true, name: true, kind: true,
              sites: { select: { id: true, domain: true, active: true } },
              monitors: {
                select: {
                  id: true, name: true, type: true, enabled: true,
                  checks: { orderBy: { checkedAt: 'desc' }, take: 1, select: { checkedAt: true, isUp: true } },
                  incidents: { where: { status: 'open' }, select: { id: true } },
                },
              },
            },
          },
        },
      },
      deployments: {
        orderBy: { deployedAt: 'desc' }, take: 20,
        select: { id: true, version: true, commitSha: true, source: true, status: true, deployedAt: true },
      },
    },
  });
  if (!project) notFound();
  return <ProjectDetailView project={project} canManage={access.membership.role === 'owner' || access.membership.role === 'admin'} />;
}
