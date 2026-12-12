import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import SharedReportPage from './page';

const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), getReportData: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { shareLink: { findUnique: mocks.findUnique } } }));
vi.mock('@/lib/reports', () => ({ defaultDateRange: () => ({}), getReportData: mocks.getReportData }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('Unavailable'); } }));

const page = () => SharedReportPage({ params: Promise.resolve({ token: 'synthetic' }) });
const link = { site: { name: 'Test' }, org: { name: 'Sample' }, name: 'Test', siteId: 'site' };
beforeEach(() => vi.resetAllMocks());

it('does not load any report for an empty, obsolete, expired or revoked link', async () => {
  for (const fields of [
    { reports: [] }, { reports: ['bad'] }, { reports: ['overview'], expiresAt: new Date(0) },
    { reports: ['revenue'], revokedAt: new Date() },
  ]) {
    mocks.findUnique.mockResolvedValue({ ...link, ...fields });
    await expect(page()).rejects.toThrow('Unavailable');
  }
  expect(mocks.getReportData).not.toHaveBeenCalled();
});

it('renders only the requested report and no JSON fallback', async () => {
  mocks.findUnique.mockResolvedValue({ ...link, reports: ['uptime_summary'] });
  mocks.getReportData.mockResolvedValue({ totalChecks: 2, uptimePercentage: 50, avgResponseTime: null, currentStatus: 'up' });
  const html = renderToStaticMarkup(await page());
  expect(mocks.getReportData).toHaveBeenCalledExactlyOnceWith('uptime_summary', 'site', {});
  expect(html).toContain('50.00%');
  expect(html).not.toMatch(/Revenue|<pre|0ms/);
});
