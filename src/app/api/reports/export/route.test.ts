import { beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';

const query = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth', () => ({ auth: async () => ({ user: { id: 'tester' } }) }));
vi.mock('@/lib/site-access', () => ({ verifySiteAccess: async () => true }));
vi.mock('@/lib/prisma', () => ({ prisma: { $queryRaw: query } }));

function download(format: string, reports = 'pages') {
  const params = new URLSearchParams({
    siteId: '89c6b525-583e-4081-9f08-140d38cc6a43', reports, format,
    from: '2025-01-01T00:00:00Z', to: '2025-02-01T00:00:00Z',
  });
  return GET(new Request(`https://example.invalid/api/reports/export?${params}`));
}

beforeEach(() => {
  query.mockReset();
  const rows = Array.from({ length: 1034 }, (_, i) => ({
    pathname: `/p-${i}`, views: BigInt(3), visitors: BigInt(2),
  }));
  query.mockImplementation(async (parts, _filter, order, limit, offset) => {
    if (parts.join('').includes('FROM "Event"')) return [];
    expect(order.sql).toBe('views DESC, "pathname"');
    return rows.slice(offset, offset + limit);
  });
});

it('streams all page groups with a stable JSON envelope alongside other reports', async () => {
  const res = await download('json', 'events,pages');
  const { data } = await res.json();
  expect(data.events).toEqual([]);
  expect(data.pages.total).toBe(1034);
  expect(data.pages.data).toHaveLength(1034);
  expect(data.pages.data.at(-1)).toEqual({ pathname: '/p-1033', views: 3, visitors: 2 });
  expect(query).toHaveBeenCalledTimes(3);
});

it('continues CSV row numbering between batches', async () => {
  const res = await download('csv');
  const text = await res.text();
  expect(text).toContain('"pages","data[1033]","pathname","/p-1033"');
  expect(text.match(/"pathname"/g)).toHaveLength(1034);
  expect(query).toHaveBeenCalledTimes(2);
});

it('keeps the selection order when streamed pages precede other reports', async () => {
  query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  const { data } = await (await download('json', 'pages,events')).json();
  expect(Object.keys(data)).toEqual(['pages', 'events']);
  expect(data.pages).toEqual({ data: [], total: 0, page: 1, limit: 0 });
  query.mockResolvedValueOnce([{ name: 'signup', count: BigInt(2), visitors: BigInt(2) }]);
  const csv = await (await download('csv', 'pages,events')).text();
  expect(csv).toContain('"events","[0]","name","signup"');
  expect(csv.indexOf('"pages","data[1033]"')).toBeGreaterThan(0);
  expect(csv.indexOf('"pages","data[1033]"')).toBeLessThan(csv.indexOf('"events"'));
});

it('keeps empty pages valid and rejects unknown selections', async () => {
  query.mockResolvedValue([]);
  expect((await (await download('json')).json()).data.pages).toMatchObject({ data: [], total: 0 });
  expect((await download('json', 'invalid')).status).toBe(400);
});
