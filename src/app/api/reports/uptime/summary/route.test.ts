import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';

const db = vi.hoisted(() => ({
  aggregate: vi.fn(), findFirst: vi.fn(), count: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({ auth: async () => ({ user: { id: 'tester' } }) }));
vi.mock('@/lib/site-access', () => ({ verifySiteAccess: async () => true }));
vi.mock('@/lib/prisma', () => ({ prisma: { uptimeCheck: db } }));

const url = 'https://example.invalid/api/reports/uptime/summary?siteId=89c6b525-583e-4081-9f08-140d38cc6a43';

beforeEach(() => vi.resetAllMocks());

it('uses the selected dates for the overview card and the last status', async () => {
  db.aggregate.mockResolvedValue({ _count: { id: 1 }, _avg: { responseTime: null } });
  db.count.mockResolvedValue(1);
  db.findFirst.mockResolvedValue({ isUp: true, checkedAt: new Date('2025-05-01T12:00Z') });
  const response = await GET(new Request(url + '&from=2025-05-01&to=2025-05-02'));
  expect(await response.json()).toMatchObject({ currentStatus: 'up', avgResponseTime: null });
  for (const query of [db.aggregate, db.count, db.findFirst]) {
    expect(query.mock.calls[0][0].where.checkedAt).toEqual({
      gte: new Date('2025-05-01Z'), lte: new Date('2025-05-02Z'),
    });
  }
});

it('rejects an incomplete date range', async () => {
  expect((await GET(new Request(url + '&from=2025-05-01'))).status).toBe(400);
  expect(db.aggregate).not.toHaveBeenCalled();
});
