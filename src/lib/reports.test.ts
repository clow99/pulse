import { beforeEach, expect, it, vi } from 'vitest';
import { getAiSourcesReport, getEventsReport, getOverviewReport, getPageDetail, getPagesReport, getReportData, getRevenueReport, getUptimeReport } from './reports';
import { runAgentReport } from './agent-reports';

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  uptimeCheck: { findMany: vi.fn(), aggregate: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
  event: { findMany: vi.fn() },
  pageview: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  goal: { findMany: vi.fn() },
}));
vi.mock('./prisma', () => ({ prisma: db }));

const range = { fromDate: new Date('2026-11-21Z'), toDate: new Date('2026-12-01Z') };
beforeEach(() => vi.resetAllMocks());

it('keeps page detail queries scoped to the exact path, site and time period', async () => {
  const pathname = '/some_100%/docs';
  db.$queryRaw.mockResolvedValueOnce([{ period: new Date('2026-11-22T00:00Z'), visitors: BigInt(1), pageviews: BigInt(3) }]);
  db.pageview.groupBy.mockResolvedValueOnce([{ referrer: '', _count: { id: 3 } }])
    .mockResolvedValueOnce([{ device: 'Mobile', _count: { id: 3 } }]);
  expect(await getPageDetail('test', range, pathname)).toEqual({
    timeseries: [{ date: '2026-11-22', visitors: 1, pageviews: 3 }],
    referrers: [{ name: 'Direct or unknown', views: 3 }],
    devices: [{ name: 'Mobile', views: 3 }],
  });
  const [, bucket, siteId, from, to, path] = db.$queryRaw.mock.calls[0];
  expect(bucket.sql).toContain("date_trunc('day'");
  expect([siteId, ...from.values, ...to.values, ...path.values]).toEqual(['test', range.fromDate, range.toDate, pathname]);
  expect(path.sql).toBe('AND "pathname" = ?');
  for (const [args] of db.pageview.groupBy.mock.calls) {
    expect(args.where).toEqual({ siteId: 'test', pathname, timestamp: { gte: range.fromDate, lte: range.toDate } });
    expect(args.take).toBe(5);
  }
});

it.each([
  ['2026-03-08T05:00:00Z', '2026-03-09T03:59:59.999Z'],
  ['2026-11-01T04:00:00Z', '2026-11-02T04:59:59.999Z'],
])('uses the same UTC bounds for raw reports and Prisma filters on a Toronto clock change (%s)', async (from, to) => {
  const dates = { fromDate: new Date(from), toDate: new Date(to) };
  db.$queryRaw.mockResolvedValue([]);
  db.pageview.count.mockResolvedValue(0);
  db.event.findMany.mockResolvedValue([]);
  await getOverviewReport('test', dates);
  await getPagesReport('test', dates);
  await getEventsReport('test', dates);
  await getEventsReport('test', dates, 'purchase');
  expect(db.event.findMany.mock.calls[0][0].where.timestamp).toEqual({ gte: dates.fromDate, lte: dates.toDate });
  for (const [, ...params] of db.$queryRaw.mock.calls) {
    const values = params.flatMap((part) => part?.values ?? [part]);
    const sql = params.map((part) => part?.sql ?? '').join(' ');
    expect(sql.match(/::timestamptz AT TIME ZONE 'UTC'/g)).toHaveLength(2);
    // The previous period is the only query with different start and end instants.
    if (values.some((value) => value instanceof Date && value < dates.fromDate)) continue;
    expect(values).toEqual(expect.arrayContaining([dates.fromDate, dates.toDate]));
  }
});

it.each([20, 100])('uses two queries for %i page groups and one for all event groups', async (limit) => {
  const rows = Array.from({ length: limit }, (_, i) => ({ pathname: `/p${i}`, views: BigInt(4), visitors: BigInt(2) }));
  db.$queryRaw.mockResolvedValueOnce(rows).mockResolvedValueOnce([{ count: BigInt(limit) }]);
  const pages = await getPagesReport('test', range, { limit, search: 'p' });
  expect(pages.data[0]).toEqual({ pathname: '/p0', views: 4, visitors: 2 });
  expect(pages.total).toBe(limit);
  expect(db.$queryRaw).toHaveBeenCalledTimes(2);
  expect(db.$queryRaw.mock.calls[0][2].sql).toBe('views DESC, "pathname"');
  db.$queryRaw.mockResolvedValueOnce([{ name: 'click', count: BigInt(11), visitors: BigInt(3) }]);
  expect(await getEventsReport('test', range)).toEqual([{ name: 'click', count: 11, uniqueTriggers: 3 }]);
  expect(db.$queryRaw).toHaveBeenCalledTimes(3);
});

it.each([
  ['visitors', 'asc', 'visitors ASC, "pathname"'],
  ['views', 'asc', 'views ASC, "pathname"'],
  ['pathname', 'desc', '"pathname" DESC'],
] as const)('sorts all matching paths by %s before pagination and counts distinct visits once', async (sort, direction, order) => {
  db.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: BigInt(24), views: BigInt(125), visitors: BigInt(12) }]);
  const report = await getPagesReport('test', range, { page: 2, limit: 20, sort, direction, search: '/50%_off' });
  expect(report).toMatchObject({ total: 24, views: 125, visitors: 12, page: 2 });
  const [strings, filter, ordering, limit, offset] = db.$queryRaw.mock.calls[0];
  expect(strings.join('?')).toContain('ORDER BY ?');
  expect(ordering.sql).toBe(order);
  expect([limit, offset]).toEqual([20, 20]);
  expect(filter.values).toContain('%/50\\%\\_off%');
  expect(db.$queryRaw.mock.calls[1][1].values).toEqual(filter.values);
});

it('keeps null timings out of averages and leaves gaps for unmeasured days', async () => {
  db.uptimeCheck.findMany.mockResolvedValue([
    { checkedAt: new Date('2026-11-29T15:00Z'), isUp: true, responseTime: null },
    { checkedAt: new Date('2026-11-28T15:00Z'), isUp: true, responseTime: 480 },
    { checkedAt: new Date('2026-11-28T14:00Z'), isUp: false, responseTime: null },
  ]);
  const report = await getUptimeReport('test', range);
  expect(report.summary).toMatchObject({ totalChecks: 3, avgResponseTime: 480 });
  expect(report.timeseries.map((row) => [row.avgResponseTime, row.uptimePercentage])).toEqual([[480, 50], [null, 100]]);
});

it('bounds aggregates, successes and last checks at both ends for exports and agent reports', async () => {
  db.uptimeCheck.aggregate.mockResolvedValue({ _count: { id: 2 }, _avg: { responseTime: null } });
  db.uptimeCheck.count.mockResolvedValue(1);
  db.uptimeCheck.findFirst.mockResolvedValue(null);
  for (const run of [getReportData, runAgentReport]) {
    expect(await run('uptime_summary', 'test', range)).toMatchObject({ uptimePercentage: 50, avgResponseTime: null });
  }
  for (const query of [db.uptimeCheck.aggregate, db.uptimeCheck.findFirst, db.uptimeCheck.count]) {
    expect(query).toHaveBeenCalledTimes(2);
    for (const [args] of query.mock.calls) {
      expect(args.where.checkedAt).toEqual({ gte: range.fromDate, lte: range.toDate });
    }
  }
});

it('groups totals, averages, breakdowns and AI attribution by currency without combining them', async () => {
  const orders = ['USD', 'CAD', 'USD'].map((currency, i) => ({
    id: String(i), revenueCurrency: currency, revenueValue: i === 2 ? 20 : 100,
    utmSource: 'chatgpt', visitId: null, name: 'sale', pathname: '/checkout',
  }));
  db.event.findMany.mockResolvedValue(orders);
  db.pageview.findMany.mockResolvedValue([]);
  db.goal.findMany.mockResolvedValue([]);
  const report = await getRevenueReport('test', range);
  expect(report.summary).toEqual({
    totalRevenue: null, averageOrderValue: null, orders: 3, currency: 'MIXED',
    byCurrency: [
      { currency: 'CAD', totalRevenue: 100, averageOrderValue: 100, orders: 1 },
      { currency: 'USD', totalRevenue: 120, averageOrderValue: 60, orders: 2 },
    ],
  });
  expect(report.breakdowns.sources.map((row) => [row.currency, row.revenue])).toEqual([['CAD', 100], ['USD', 120]]);
  const ai = await getAiSourcesReport('test', range);
  expect(ai.summary.revenue).toBeNull();
  expect(ai.sources[0].byCurrency).toEqual(report.summary.byCurrency);
  db.event.findMany.mockResolvedValue([orders[0]]);
  expect((await getRevenueReport('test', range)).summary).toMatchObject({ totalRevenue: 100, currency: 'USD', orders: 1 });
});
