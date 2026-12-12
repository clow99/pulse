import type { Prisma } from '@prisma/client';

export const siteServiceSelect = {
  _count: { select: { sites: true } },
  monitors: {
    where: { enabled: true },
    select: { id: true, name: true, type: true, config: true, createdAt: true },
  },
} satisfies Prisma.ServiceSelect;

export function defaultSiteCheck(site: { id: string; domain: string }) {
  return {
    managedSiteId: site.id, url: `https://${site.domain}`,
    method: 'HEAD', expectedStatusMin: 200, expectedStatusMax: 399,
  };
}

export function siteMonitors(site: {
  id: string; name: string; domain: string; createdAt: Date;
  service: Prisma.ServiceGetPayload<{ select: typeof siteServiceSelect }> | null;
}) {
  const service = site.service;
  if (!service) return [];
  return service.monitors.map((monitor) => {
    const config = monitor.config as Record<string, unknown> | null;
    // Earlier site creation ran in one transaction, giving the original pair the same timestamp.
    const original = config?.managedSiteId === undefined
      && monitor.createdAt.getTime() === site.createdAt.getTime()
      && monitor.name === `${site.name} HTTP` && config?.method === 'HEAD'
      && config.expectedStatusMin === 200 && config.expectedStatusMax === 399
      && Object.keys(config).length === 4;
    const managed = service._count.sites === 1 && monitor.type === 'http'
      && config?.url === `https://${site.domain}` && (config.managedSiteId === site.id || original);
    return { id: monitor.id, name: monitor.name, managed };
  });
}
