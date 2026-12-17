import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { countReportBundle, pageCountPaths } from './page-counts';
import { countMetrics } from '@/app/(dashboard)/overview/page-count-metrics';
import sites from '../../deploy/echo/page-counts/sites.json';

describe('first-party page counts', () => {
  it('requires both the installed organization and exact domain', () => {
    const org = 'test-workspace';
    const checksum = sites.workspaceIdSha256;
    try {
      sites.workspaceIdSha256 = createHash('sha256').update(org).digest('hex');
      expect(Object.keys(sites.pages)).toHaveLength(18);
      expect(pageCountPaths(org, 'gitreaper.dev')).toContain('/install');
      expect(pageCountPaths('another-workspace', 'gitreaper.dev')).toBeUndefined();
      expect(pageCountPaths(org, 'cloud.gitreaper.dev')).toBeUndefined();
      expect(pageCountPaths(org, 'any2image.com')).toBeUndefined();
      expect(pageCountPaths(org, '__proto__')).toBeUndefined();
    } finally {
      sites.workspaceIdSha256 = checksum;
    }
  });

  it('removes unmeasured session fields from both summary and detail rows without mutating normal reports', () => {
    const views = [{ pathname: '/about', views: 7, visitors: 0 }];
    const original = {
      overview: {
        stats: { visitors: 0, pageviews: 7, pageviewsChange: 12, bounceRate: 0 },
        topPages: views,
        timeseries: [{ date: '2026-12-17', visitors: 0, pageviews: 7 }],
      },
      pages: { data: views, total: 1, visitors: 0, views: 7 },
      acquisition: { sourceGroups: [{ group: 'direct', count: 7 }] },
      uptime: { checks: 100 },
    };
    const result = countReportBundle(original);
    expect(JSON.stringify(result)).not.toMatch(/visitors|bounceRate|direct/);
    expect(result.acquisition).toEqual({ collection: 'page_counts', available: false });
    expect(result.pages).toMatchObject({ views: 7, data: [{ pathname: '/about', views: 7 }] });
    expect(result.uptime).toEqual(original.uptime);
    expect(original.pages.data[0].visitors).toBe(0);
  });

  it('summarizes real hourly traffic instead of zero-valued visitor metrics', () => {
    const stats = { visitors: 0, visitorsChange: 0, pageviews: 10, pageviewsChange: 10,
      bounceRate: 0, avgPagesPerVisit: 0, avgSessionDuration: 0 };
    const rows = [0, 7, 3].map((pageviews, i) => ({ date: `2026-12-17 1${i}:00`, visitors: 0, pageviews }));
    const metrics = countMetrics(stats, rows, 6);
    expect(metrics.map(row => row.value)).toEqual([10, 2, 7, 6]);
    expect(metrics[2].detail).toBe('2026-12-17 11:00 UTC');
  });
});
