import { RevenueTotals, formatAmount } from './revenue';
import { subDays } from 'date-fns';
import { prisma } from './prisma';
import { reportTimestamp } from './report-timestamp';
import { verifySiteAccess } from './site-access';
import { pageCountPaths } from './page-counts';

export async function getAnalyticsContext(siteId: string, userId: string) {
  const access = await verifySiteAccess(userId, siteId);
  if (!access) return null;

  const { site } = access;
  const fromDate = subDays(new Date(), 30);
  const toDate = new Date();

  const [
    pageviewsCount,
    visitorsResult,
    topPagesRaw,
    topReferrersRaw,
    recentEvents,
    revenueEvents,
    goalsCount,
    funnelsCount,
    lastUptimeCheck,
    webVitalSamples,
    activeInsights,
  ] = await Promise.all([
    prisma.pageview.count({
      where: { siteId, timestamp: { gte: fromDate, lte: toDate } },
    }),
    prisma.$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT "visitId") as count
      FROM "Pageview"
      WHERE "siteId" = ${siteId}
        AND "timestamp" >= ${reportTimestamp(fromDate)}
        AND "timestamp" <= ${reportTimestamp(toDate)}
    `,
    prisma.pageview.groupBy({
      by: ['pathname'],
      where: { siteId, timestamp: { gte: fromDate, lte: toDate } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    }),
    prisma.pageview.groupBy({
      by: ['referrer'],
      where: {
        siteId,
        timestamp: { gte: fromDate, lte: toDate },
        referrer: { not: '' },
      },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    }),
    prisma.event.groupBy({
      by: ['name'],
      where: { siteId, timestamp: { gte: fromDate, lte: toDate } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    }),
    prisma.event.findMany({
      where: { siteId, revenueValue: { not: null }, timestamp: { gte: fromDate, lte: toDate } },
      select: { revenueValue: true, revenueCurrency: true, orderId: true },
    }),
    prisma.goal.count({ where: { siteId } }),
    prisma.funnel.count({ where: { siteId } }),
    prisma.uptimeCheck.findFirst({ where: { siteId }, orderBy: { checkedAt: 'desc' } }),
    prisma.webVital.findMany({
      where: { siteId, timestamp: { gte: fromDate, lte: toDate } },
      select: { name: true, value: true, rating: true },
    }),
    prisma.insight.findMany({
      where: { siteId, dismissedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
  ]);

  const poorVitals = webVitalSamples.filter((sample) => sample.rating === 'poor').length;
  const totals = new RevenueTotals();
  revenueEvents.forEach((event, i) => totals.add(Number(event.revenueValue), event.revenueCurrency, event.orderId || `event-${i}`));

  return {
    siteName: site.name,
    domain: site.domain,
    visitors: pageCountPaths(site.orgId, site.domain) ? null : Number(visitorsResult[0]?.count ?? 0),
    pageviews: pageviewsCount,
    topPages: topPagesRaw.map((p) => `${p.pathname} (${p._count.id} views)`).join(', ') || 'No data',
    topReferrers: topReferrersRaw.map((r) => `${r.referrer} (${r._count.id})`).join(', ') || 'No referrer data',
    events: recentEvents.map((e) => `${e.name} (${e._count.id}x)`).join(', ') || 'No events tracked',
    revenue: revenueEvents.length
      ? totals.summary().byCurrency.map((row) => `${formatAmount(row.currency, row.totalRevenue)} across ${row.orders} order(s)`).join(', ')
      : 'No revenue events tracked',
    goals: goalsCount,
    funnels: funnelsCount,
    uptime: lastUptimeCheck
      ? `${lastUptimeCheck.isUp ? 'up' : 'down'} (${lastUptimeCheck.statusCode || 'N/A'}, ${lastUptimeCheck.responseTime == null ? 'no timing' : `${lastUptimeCheck.responseTime}ms`})`
      : 'No uptime checks yet',
    performance: webVitalSamples.length
      ? `${poorVitals}/${webVitalSamples.length} web vital samples rated poor`
      : 'No web vitals collected',
    insights: activeInsights.map((insight) => `${insight.severity}: ${insight.title}`).join('; ') || 'No active insights',
  };
}
