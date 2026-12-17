'use client';

import Link from 'next/link';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { useSiteReport } from '@/components/dashboard/useSiteReport';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { ReportTable } from '@/components/dashboard/ReportTable';
import { UptimeTimeline } from '@/components/dashboard/UptimeTimeline';
import { UptimeResponseChart } from '@/components/dashboard/UptimeResponseChart';
import type { UptimeSummary, UptimeTimeseriesPoint, UptimeCheckResult } from '@/types';
import { availabilitySeries } from './availability';
import styles from './uptime.module.css';

interface UptimeData {
  summary: UptimeSummary;
  timeseries: UptimeTimeseriesPoint[];
  recentChecks: UptimeCheckResult[];
}

const displayTime = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'UTC', hour12: false,
});

function timeLabel(value: string) {
  return <time dateTime={value} title={value}>{displayTime.format(new Date(value))}</time>;
}

const checksColumns = [
  { key: 'checkedAt', header: 'Time (UTC)', render: (value: unknown) => timeLabel(String(value)) },
  {
    key: 'isUp', header: 'Status',
    render: (value: unknown, row: Record<string, unknown>) => (
      <span className={styles.result} data-up={Boolean(value)}>
        <DashboardIcon name={value ? 'check' : 'close'} />{value ? 'Up' : 'Down'}
        {typeof row.error === 'string' && row.error && <small>{row.error}</small>}
      </span>
    ),
  },
  { key: 'statusCode', header: 'HTTP', render: (value: unknown) => value ? String(value) : '—' },
  { key: 'responseTime', header: 'Response', render: (value: unknown) => value == null ? '—' : `${value} ms` },
];

export default function UptimePage() {
  const report = useSiteReport<UptimeData>('uptime');
  const { from, to, siteId, loading } = report;
  const data = report.data ?? report.previousData;
  const { canManage } = useDashboard();
  const summary = data?.summary;
  const { points, individual } = availabilitySeries(data?.timeseries ?? [], data?.recentChecks ?? []);
  const descriptor = individual ? `Last ${points.length} checks` : points[0]?.date.includes(' ') ? 'Hourly averages' : 'Daily averages';
  return (
    <div className={`pulse-page ${styles.page}`}>
      <SiteReportHeader title="Uptime" description="Availability and response times" range={report} />
      <ReportContent report={{ ...report, loading: loading && !data }}>
        {summary && summary.totalChecks > 0 ? (
          <div className={styles.stack} aria-busy={loading}>
            <dl className={styles.metrics}>
              <div>
                <dt>Last check in range</dt>
                <dd data-state={summary.currentStatus}>
                  {summary.currentStatus === 'up' ? 'Up' : summary.currentStatus === 'down' ? 'Down' : 'Unknown'}
                  {summary.lastCheck && <small>{timeLabel(summary.lastCheck.checkedAt)} UTC</small>}
                </dd>
              </div>
              <div><dt>Uptime</dt><dd>{summary.uptimePercentage.toFixed(2)}%</dd></div>
              <div><dt>Avg. response</dt><dd>{summary.avgResponseTime === null ? '—' : `${summary.avgResponseTime} ms`}</dd></div>
              <div><dt>Total checks</dt><dd>{summary.totalChecks.toLocaleString()}</dd></div>
            </dl>
            {points.length > 1 && (
              <UptimeTimeline key={`${siteId}:${from}:${to}`} data={points} individual={individual} />
            )}
            {points.filter((point) => point.avgResponseTime !== null).length > 1 && (
              <section className={styles.chart} aria-label="Response time history">
                <header><h2>Response time</h2><span>{descriptor} · UTC</span></header>
                <UptimeResponseChart data={points} height={222} individual={individual} />
              </section>
            )}
            <section>
              <header className={styles.recentHeader}>
                <h2>Recent checks</h2>
                <div>
                  {canManage && <Link href={`/settings/monitoring?siteId=${siteId}`}>Manage alerts <DashboardIcon name="arrow" /></Link>}
                  <button className="pulse-icon-button" type="button" aria-label="Refresh checks" title="Refresh checks"
                    disabled={loading} onClick={report.retry}>
                    <DashboardIcon name="refresh" className={loading ? 'pulse-is-spinning' : ''} />
                  </button>
                </div>
              </header>
              <ReportTable columns={checksColumns} data={data?.recentChecks ?? []} label="Recent uptime checks" />
            </section>
          </div>
        ) : (
          <section className="pulse-overview-state">
            <DashboardIcon name="uptime" width={30} height={30} />
            <h2>No checks in this period</h2>
            <p>Try a wider date range. If you just added the site, the first check may take a few minutes.</p>
            <button type="button" className="pulse-action-button" disabled={loading} onClick={report.retry}><DashboardIcon name="refresh" />{loading ? 'Refreshing…' : 'Refresh results'}</button>
          </section>
        )}
      </ReportContent>
    </div>
  );
}
