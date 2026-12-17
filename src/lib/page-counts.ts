import { createHash } from 'node:crypto';
import counters from '../../deploy/echo/page-counts/sites.json';
import type { getOverviewReport, getPagesReport } from './reports';

// Only the installed workspace owns these feeds. Matching a domain or a workspace
// name alone must never change collection for another customer or self-host.
export function pageCountPaths(orgId?: string, domain?: string): readonly string[] | undefined {
  if (!orgId || !domain || !Object.hasOwn(counters.pages, domain)) return;
  if (createHash('sha256').update(orgId).digest('hex') !== counters.workspaceIdSha256) return;
  return counters.pages[domain as keyof typeof counters.pages];
}

// Omit unavailable metrics from downloads and shared reports. A zero would
// suggest that sessions were measured and no visitors came to the site.
export function countReportBundle(bundle: Record<string, unknown>) {
  const result = { ...bundle };
  const overview = bundle.overview as Awaited<ReturnType<typeof getOverviewReport>> | undefined;
  const pages = bundle.pages as Awaited<ReturnType<typeof getPagesReport>> | undefined;
  if (overview) {
    result.overview = {
      collection: 'page_counts',
      stats: { pageviews: overview.stats.pageviews, pageviewsChange: overview.stats.pageviewsChange },
      timeseries: overview.timeseries.map(({ date, pageviews }) => ({ date, pageviews })),
      topPages: overview.topPages.map(({ pathname, views }) => ({ pathname, views })),
    };
  }
  if (pages) {
    result.pages = {
      collection: 'page_counts', total: pages.total, page: pages.page, limit: pages.limit, views: pages.views,
      data: pages.data.map(({ pathname, views }) => ({ pathname, views })),
    };
  }
  for (const key of ['acquisition', 'ai_sources', 'technology', 'performance']) {
    if (key in bundle) result[key] = { collection: 'page_counts', available: false };
  }
  return result;
}
