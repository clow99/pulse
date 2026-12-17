'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { formatAmount, type CurrencyTotal } from '@/lib/revenue';
import { format, parseISO } from 'date-fns';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { StatsCards, type StatItem } from '@/components/dashboard/StatsCards';
import { TrafficHistory } from '@/components/dashboard/TrafficHistory';
import { DateRangePicker } from '@/components/dashboard/DateRangePicker';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { UptimeSummaryCard } from '@/components/dashboard/UptimeSummaryCard';
import { useReportDateRange } from '@/components/dashboard/useReportDateRange';
import { reportDateRange } from '@/lib/report-date-range';
import { countMetrics } from './page-count-metrics';
import styles from './overview.module.css';
import type {
  StatsOverview,
  TimeseriesPoint,
  TopPage,
  TopReferrer,
  UptimeSummary,
} from '@/types';

interface OverviewData {
  stats: StatsOverview;
  timeseries: TimeseriesPoint[];
  topPages: TopPage[];
  topReferrers: TopReferrer[];
}
interface EventSummary {
  name: string;
  count: number;
  uniqueTriggers: number;
}
interface RevenueSummary {
  byCurrency: CurrencyTotal[];
}
interface InsightItem {
  id: string;
  severity: string;
  title: string;
  body: string;
}
interface ReportState {
  key: string;
  overview: OverviewData;
  events: EventSummary[] | null;
  revenue: RevenueSummary | null;
  insights: InsightItem[] | null;
  uptime: UptimeSummary | null;
  unavailable: string[];
}

export default function OverviewPage() {
  const { selectedSite: site, canManage } = useDashboard();
  const siteId = site?.id || '';
  const countedPaths = site?.countedPaths;
  const { from, to, setRange } = useReportDateRange();
  const key = `${siteId}:${from}:${to}`;
  const [result, setResult] = useState<ReportState | null>(null);
  const [failure, setFailure] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [updated, setUpdated] = useState('');
  const report = result?.key === key ? result : null;
  const error = failure?.key === key ? failure.message : '';
  const loading = !!siteId && (pending || (!report && !error));
  const range = reportDateRange(from, to);
  const reportParams = new URLSearchParams({ siteId, ...range });
  const href = (path: string) =>
    `/${path}?${new URLSearchParams({ siteId, from, to })}`;
  const startDate = parseISO(from);
  const endDate = parseISO(to);
  const sameYear = startDate.getFullYear() === endDate.getFullYear();
  const sameMonth = sameYear && startDate.getMonth() === endDate.getMonth();
  const period = from === to
    ? format(startDate, 'MMM d, yyyy')
    : `${format(startDate, sameYear ? 'MMM d' : 'MMM d, yyyy')} – ${format(endDate, sameMonth ? 'd, yyyy' : 'MMM d, yyyy')}`;
  const [rangeOpen, setRangeOpen] = useState(false);
  const rangeButton = useRef<HTMLButtonElement>(null);
  function closeRange() {
    setRangeOpen(false);
    rangeButton.current?.focus();
  }

  useEffect(() => {
    if (!siteId) return;
    const controller = new AbortController();
    setPending(true);
    setFailure(null);
    setResult(null);
    const query = new URLSearchParams({ siteId, ...reportDateRange(from, to) });
    async function read<T>(url: string): Promise<T> {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? 'Your session has expired. Sign in again to view reports.'
            : 'We couldn’t load this report. Please try again.',
        );
      return response.json();
    }
    async function load() {
      const responses = await Promise.allSettled([
        read<OverviewData>(`/api/reports/overview?${query}`),
        countedPaths ? Promise.resolve([]) : read<EventSummary[]>(`/api/reports/events?${query}`),
        countedPaths ? Promise.resolve({ summary: { byCurrency: [] } }) : read<{ summary: RevenueSummary }>(`/api/reports/revenue?${query}`),
        read<InsightItem[]>(`/api/insights?${new URLSearchParams({ siteId })}`),
        read<UptimeSummary>(
          `/api/reports/uptime/summary?${query}`,
        ),
      ]);
      if (controller.signal.aborted) return;
      const [overview, events, revenue, insights, uptime] = responses;
      if (overview.status === 'rejected') {
        setFailure({
          key,
          message:
            overview.reason instanceof Error
              ? overview.reason.message
              : 'We couldn’t load this report. Please try again.',
        });
      } else {
        const names = ['Traffic', 'Events', 'Revenue', 'Insights', 'Uptime'];
        setResult({
          key,
          overview: overview.value,
          events: events.status === 'fulfilled' ? events.value : null,
          revenue:
            revenue.status === 'fulfilled' ? revenue.value.summary : null,
          insights:
            insights.status === 'fulfilled' ? insights.value.slice(0, 3) : null,
          uptime: uptime.status === 'fulfilled' ? uptime.value : null,
          unavailable: responses.flatMap((response, index) =>
            response.status === 'rejected' ? [names[index]] : [],
          ),
        });
        setUpdated(
          new Date().toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          }),
        );
      }
      setPending(false);
    }
    void load();
    return () => controller.abort();
  }, [siteId, from, to, key, refresh, countedPaths]);

  async function exportReport() {
    setExporting(true);
    setExportError(null);
    try {
      const response = await fetch(
        `/api/reports/export?${reportParams}&reports=overview&format=csv`,
      );
      if (!response.ok) throw new Error('Export failed. Please try again.');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `pulse-overview-${from}-${to}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError({ key, message: 'Export failed. Please try again.' });
    } finally {
      setExporting(false);
    }
  }

  const data = report?.overview;
  const referrers = data?.topReferrers.slice(0, 5) ?? [];
  const stats: StatItem[] = data && countedPaths ? countMetrics(data.stats, data.timeseries, countedPaths) : data
    ? [
        {
          label: 'Visitors',
          value: data.stats.visitors,
          change: data.stats.visitorsChange,
          detail: 'vs. previous period',
        },
        {
          label: 'Pageviews',
          value: data.stats.pageviews,
          change: data.stats.pageviewsChange,
          detail: 'vs. previous period',
        },
        {
          label: 'Views per visit',
          value: data.stats.avgPagesPerVisit,
          change: 0,
          hideChange: true,
          formatFn: (n) => n.toFixed(2),
          detail: 'Pages explored per visit',
        },
        {
          label: 'Bounce rate',
          value: data.stats.bounceRate,
          change: 0,
          hideChange: true,
          formatFn: (n) => `${n.toFixed(1)}%`,
          detail: 'Single-page visits',
        },
      ]
    : [];

  return (
    <div className="pulse-page pulse-overview-page">
      <header
        className="pulse-overview-heading"
        onKeyDown={(event) => {
          if (rangeOpen && event.key === 'Escape' && !event.defaultPrevented) {
            closeRange();
          }
        }}
      >
        <div className="pulse-overview-title">
          <div>
            <h1>Overview</h1>
            {site && <p className={styles.domain}>{site.domain}{countedPaths ? ' · Server-side page counts' : ''}</p>}
          </div>
          {siteId && (
            <span className="pulse-update-time" role="status">
              {loading ? 'Updating…' : error ? 'Unavailable' : `Updated ${updated}`}
            </span>
          )}
        </div>
        {siteId && (
          <>
            <button
              type="button"
              className="pulse-action-button pulse-date-toggle"
              ref={rangeButton}
              aria-expanded={rangeOpen}
              aria-controls="overview-range"
              aria-label={`Reporting period, ${period}`}
              onClick={() => setRangeOpen(!rangeOpen)}
            >
              <DashboardIcon name="calendar" />
              {period}
            </button>
            <div id="overview-range" hidden={!rangeOpen}>
              {rangeOpen && (
                <DateRangePicker
                  from={from}
                  to={to}
                  showSummary={false}
                  onChange={(start, end) => {
                    setRange(start, end);
                    closeRange();
                  }}
                />
              )}
            </div>
            <button
              type="button"
              className="pulse-icon-button"
              aria-label="Refresh report"
              title="Refresh report"
              disabled={loading}
              onClick={() => setRefresh((n) => n + 1)}
            >
              <DashboardIcon
                name="refresh"
                className={loading ? 'pulse-is-spinning' : ''}
              />
            </button>
            <button
              type="button"
              className="pulse-action-button primary"
              aria-label={exporting ? 'Exporting…' : 'Export CSV'}
              title="Export CSV"
              disabled={!report || loading || exporting}
              onClick={exportReport}
            >
              <DashboardIcon name="download" />
              <span>{exporting ? 'Exporting…' : 'CSV'}</span>
            </button>
          </>
        )}
      </header>

      {!siteId ? (
        <section className="pulse-overview-state">
          <DashboardIcon name="overview" width={36} height={36} />
          <h2>No active sites</h2>
          <p>{canManage
            ? 'Add a site or resume tracking on a paused site to see reports here.'
            : 'Ask an owner or admin to add a site or resume tracking.'}</p>
          <Link className="pulse-action-button primary" href="/settings/sites">
            View sites
            <DashboardIcon name="arrow" />
          </Link>
        </section>
      ) : (
        <>
          {exportError?.key === key && (
            <div className="pulse-report-notice" role="alert">
              {exportError.message}
            </div>
          )}
          {error ? (
            <section className="pulse-overview-state" role="alert">
              <DashboardIcon name="overview" width={36} height={36} />
              <h2>Your report couldn’t be loaded.</h2>
              <p>{error}</p>
              <button
                className="pulse-action-button primary"
                onClick={() => setRefresh((n) => n + 1)}
              >
                Try again
              </button>
            </section>
          ) : loading ? (
            <div
              className="pulse-overview-skeleton"
              role="status"
              aria-label="Loading analytics"
            >
              <div className="pulse-metric-skeletons">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} />
                ))}
              </div>
              <div className="pulse-chart-skeleton" />
            </div>
          ) : (
            report &&
            data && (
              <>
                {report.unavailable.length > 0 && (
                  <div className="pulse-report-notice" role="status">
                    <span>
                      {report.unavailable.join(', ')} temporarily unavailable.
                      Traffic data is still shown below.
                    </span>
                    <button
                      type="button"
                      onClick={() => setRefresh((n) => n + 1)}
                    >
                      Retry
                    </button>
                  </div>
                )}
                {data.stats.pageviews > 0 && <StatsCards
                  stats={stats}
                  className="pulse-overview-metrics"
                  staticValues
                />}
                {data.stats.pageviews === 0 ? (
                  <section className={styles.noTraffic} aria-labelledby="traffic-title">
                    <div>
                      <h2 id="traffic-title">No pageviews in this period</h2>
                      <p>
                        Uptime checks run separately. To see pageviews, try a wider date range
                        {canManage ? ' or check that this site is sending data to Pulse.' : ' or ask an admin to check the tracker.'}
                      </p>
                      <div className={styles.actions}>
                        {canManage && <Link className="pulse-action-button primary" href={`/settings/sites?setup=${siteId}`}>Check tracker setup <DashboardIcon name="arrow" /></Link>}
                        <Link className="pulse-action-button" href={href('uptime')}><DashboardIcon name="uptime" />View uptime</Link>
                      </div>
                    </div>
                    <div className={styles.symbol} aria-hidden="true"><DashboardIcon name="overview" /></div>
                  </section>
                ) : <>
                <section
                  className="pulse-chart-container pulse-traffic-card"
                  aria-labelledby="traffic-title"
                >
                  <TrafficHistory data={data.timeseries} countsOnly={!!countedPaths} />
                </section>
                <div className="pulse-overview-breakdowns">
                  <section className="pulse-chart-container">
                    <div className="pulse-panel-heading">
                      <div>
                        <h2>Top pages</h2>
                      </div>
                      <Link href={href('pages')} aria-label="View all pages">
                        View all
                        <DashboardIcon name="arrowUpRight" />
                      </Link>
                    </div>
                    <div
                      className="pulse-overview-table-scroll"
                      role="region"
                      aria-label="Top pages"
                      tabIndex={0}
                    >
                      <table className="pulse-overview-table">
                        <thead>
                          <tr>
                            <th scope="col">Page</th>
                            <th scope="col">{countedPaths ? 'Share' : 'Visitors'}</th>
                            <th scope="col">Views</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.topPages.slice(0, 5).map((page) => (
                            <tr key={page.pathname}>
                              <th scope="row">
                                <code title={page.pathname}>
                                  {page.pathname}
                                </code>
                              </th>
                              <td>{countedPaths ? `${(page.views * 100 / data.stats.pageviews).toFixed(1)}%` : page.visitors.toLocaleString()}</td>
                              <td>{page.views.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!data.topPages.length && (
                        <p className="pulse-breakdown-empty">
                          Pages will appear after your first visits.
                        </p>
                      )}
                    </div>
                  </section>
                  {countedPaths ? <section className={`pulse-chart-container ${styles.counter}`}>
                    <div className="pulse-panel-heading">
                      <h2>What counts as a view?</h2>
                      <DashboardIcon name="globe" />
                    </div>
                    <p>A view is a public page request that reaches the site’s server. Reloads count again. In-app navigation and pages served from a cache may skip the server.</p>
                    <p>Pulse records the site, path and minute. Unique visitors, sessions and referrals are unavailable.</p>
                    {canManage && <Link className="pulse-action-button" href={`/settings/sites?setup=${siteId}`}>
                      Check coverage <DashboardIcon name="arrow" />
                    </Link>}
                  </section> : <section className="pulse-chart-container">
                    <div className="pulse-panel-heading">
                      <div>
                        <h2>Top referrers</h2>
                      </div>
                      <Link href={href('acquisition')} aria-label="View all referrers">
                        View all
                        <DashboardIcon name="arrowUpRight" />
                      </Link>
                    </div>
                    {referrers.some((row) => row.percentage > 0) && (
                      <div className="pulse-source-share" aria-hidden="true">
                        {referrers.map((row) => (
                          <span key={row.referrer} style={{ width: `${row.percentage}%` }} />
                        ))}
                      </div>
                    )}
                    <div
                      className="pulse-overview-table-scroll"
                      role="region"
                      aria-label="Top referrers"
                      tabIndex={0}
                    >
                      <table className="pulse-overview-table">
                        <thead>
                          <tr>
                            <th scope="col">Source</th>
                            <th scope="col">Visitors</th>
                            <th scope="col" title="Share of pageviews among the top ten referrers">View share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {referrers.map((referrer) => (
                            <tr key={referrer.referrer}>
                              <th scope="row">
                                <span className="pulse-source" title={referrer.referrer}>
                                  {referrer.referrer || 'Direct / unknown'}
                                </span>
                              </th>
                              <td>{referrer.visitors.toLocaleString()}</td>
                              <td>{referrer.percentage.toFixed(1)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!data.topReferrers.length && (
                        <p className="pulse-breakdown-empty">
                          Referrers will appear when visitors arrive from other
                          sites.
                        </p>
                      )}
                    </div>
                  </section>}
                </div>
                </>}
                <aside className="pulse-overview-side">
                  <UptimeSummaryCard
                    data={report.uptime}
                    href={href('uptime')}
                  />
                  {!countedPaths && (data.stats.pageviews > 0 || !!report.events?.length || !!report.revenue?.byCurrency.length) && <section
                    className="pulse-overview-signals"
                    aria-labelledby="signals-title"
                  >
                    <div className="pulse-panel-heading">
                      <h2 id="signals-title">Engagement</h2>
                      <DashboardIcon name="events" />
                    </div>
                    <div className="pulse-signal-row">
                      <span>Tracked events</span>
                      <strong>
                        {report.events
                          ?.reduce((sum, event) => sum + event.count, 0)
                          .toLocaleString() ?? 'Unavailable'}
                      </strong>
                    </div>
                    {data.stats.pageviews > 0 && <div className="pulse-signal-row">
                      <span>Avg. session</span>
                      <strong>
                        {data.stats.avgSessionDuration >= 3600
                          ? `${Math.floor(data.stats.avgSessionDuration / 3600)}h ${Math.floor(data.stats.avgSessionDuration / 60) % 60}m`
                          : `${Math.floor(data.stats.avgSessionDuration / 60)}m ${Math.floor(data.stats.avgSessionDuration % 60)}s`}
                      </strong>
                    </div>}
                    {report.revenue?.byCurrency.map((row) => (
                      <div className="pulse-signal-row" key={row.currency}>
                        <span>Revenue</span>
                        <strong>{formatAmount(row.currency, row.totalRevenue)}</strong>
                      </div>
                    ))}
                    <Link href={href('events')}>
                      Explore events
                      <DashboardIcon name="arrow" />
                    </Link>
                  </section>}
                </aside>
                {!!report.insights?.length && (
                  <section className="pulse-overview-insights">
                    <div className="pulse-panel-heading">
                      <div>
                        <h2>Insights to explore</h2>
                      </div>
                      <Link href={href('insights')}>
                        All insights
                        <DashboardIcon name="arrow" />
                      </Link>
                    </div>
                    <div className="pulse-insight-grid">
                      {report.insights.map((insight) => (
                        <Link
                          className="pulse-insight-card"
                          href={href('insights')}
                          key={insight.id}
                        >
                          <span
                            className={`pulse-insight-severity ${insight.severity}`}
                          >
                            {insight.severity}
                          </span>
                          <h3>{insight.title}</h3>
                          <p>{insight.body}</p>
                          <span className="pulse-insight-action">
                            Review insight
                            <DashboardIcon name="arrow" />
                          </span>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
