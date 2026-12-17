import { prisma } from '@/lib/prisma';
import { getWorkspace } from '../../workspace';
import { MonitoringSettings } from './MonitoringSettings';

export const metadata = { title: 'Monitoring settings' };

export default async function MonitoringSettingsPage() {
  const { orgId, canManage } = await getWorkspace();
  const [sites, channels, pages] = await Promise.all([
    prisma.site.findMany({
      where: { orgId }, orderBy: [{ name: 'asc' }, { domain: 'asc' }],
      select: {
        id: true, name: true, domain: true, active: true, serviceId: true,
        alertRules: {
          where: { notificationChannel: { orgId } },
          select: { id: true, enabled: true, notificationChannelId: true, consecutiveFailures: true, recoveryChecks: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.notificationChannel.findMany({
      where: { orgId }, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, type: true, enabled: true, target: canManage },
    }),
    prisma.statusPage.findMany({
      where: { orgId }, orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, slug: true, enabled: true, _count: { select: { components: true } } },
    }),
  ]);

  const destinations = channels.map(({ target, ...channel }) => ({
    ...channel, target: channel.type === 'email' && canManage ? target : undefined,
  }));
  return <MonitoringSettings sites={sites} channels={destinations} pages={pages} />;
}
