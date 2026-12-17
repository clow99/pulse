import { notFound } from 'next/navigation';
import { getWorkspace } from '../../workspace';
import { prisma } from '@/lib/prisma';
import { loadMonitorHistory, monitorSummarySelect, withHistory } from '@/lib/monitor-history';
import { ProjectDetailView } from './ProjectDetailView';

interface Props { params: Promise<{ projectId: string }> }
export const metadata = { title: 'Project health' };

export default async function ProjectPage({ params }: Props) {
  const { orgId, canManage } = await getWorkspace();
  const { projectId } = await params;

  const project = await prisma.project.findUnique({
    where: { id: projectId, orgId },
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
              sites: {
                where: { orgId },
                select: { id: true, domain: true, active: true, pageviews: { take: 1, orderBy: { timestamp: 'desc' }, select: { timestamp: true } } },
              },
              monitors: { select: { ...monitorSummarySelect, name: true }, orderBy: { createdAt: 'asc' } },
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
  const history = await loadMonitorHistory(project.environments.flatMap((environment) =>
    environment.services.flatMap((service) => service.monitors.map((monitor) => monitor.id))));
  const now = new Date();
  const environments = project.environments.map((environment) => ({
    ...environment,
    services: environment.services.map((service) => ({
      ...service,
      monitors: service.monitors.map((monitor) => withHistory(monitor, history, now)),
    })),
  }));
  return <ProjectDetailView project={{ ...project, environments }} canManage={canManage} />;
}
