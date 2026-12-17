import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const auth = vi.hoisted(() => vi.fn());
const access = vi.hoisted(() => vi.fn());
const list = vi.hoisted(() => vi.fn());
const detail = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth', () => ({ auth }));
vi.mock('@/lib/site-access', () => ({ verifySiteAccess: access }));
vi.mock('@/lib/reports', async (original) => ({
  ...await original<typeof import('@/lib/reports')>(),
  getPagesReport: list,
  getPageDetail: detail,
}));

const siteId = '54dd5368-e070-4c2d-b66b-eaa9a911a886';
const from = '2026-12-15T05:00:00.000Z';
const to = '2026-12-16T04:59:59.999Z';
const range = { fromDate: new Date(from), toDate: new Date(to) };

function report(params: Record<string, string>) {
  const query = new URLSearchParams({ siteId, from, to, ...params });
  return GET(new Request(`https://pulse.example/api/reports/pages?${query}`));
}

describe('page reports', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.mockResolvedValue({ user: { id: 'reader' } });
    access.mockResolvedValue(true);
  });

  it('checks access before fetching details or the page list', async () => {
    auth.mockResolvedValueOnce(null);
    expect((await report({ pathname: '/pricing' })).status).toBe(401);
    access.mockResolvedValue(false);
    expect((await report({ pathname: '/pricing' })).status).toBe(403);
    expect((await report({})).status).toBe(403);
    expect(access).toHaveBeenCalledWith('reader', siteId);
    expect(detail).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });

  it('separates exact paths from partial searches, preserving literal characters', async () => {
    const pathname = '/docs/50%_off+test';
    detail.mockResolvedValueOnce({ timeseries: [], referrers: [], devices: [] });
    expect((await report({ pathname })).status).toBe(200);
    expect(detail).toHaveBeenCalledWith(siteId, range, pathname);
    expect(list).not.toHaveBeenCalled();
    list.mockResolvedValueOnce({ data: [], total: 0 });
    expect((await report({ search: 'docs', sort: 'visitors', direction: 'asc' })).status).toBe(200);
    expect(list).toHaveBeenCalledWith(siteId, range, expect.objectContaining({ search: 'docs', sort: 'visitors', direction: 'asc' }));
  });

  it('rejects unknown sorting fields, invalid ranges and oversized paths', async () => {
    const invalid: Record<string, string>[] = [
      { sort: 'unknown' }, { direction: 'other' }, { to: from }, { pathname: '/'.repeat(2001) },
    ];
    for (const params of invalid) {
      expect((await report(params)).status).toBe(400);
    }
    expect(detail).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });
});
