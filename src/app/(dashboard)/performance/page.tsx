'use client';

import Link from 'next/link';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { ReportTable } from '@/components/dashboard/ReportTable';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { useSiteReport } from '@/components/dashboard/useSiteReport';
import styles from './performance.module.css';

interface MetricSummary {
  name: string;
  count: number;
  average: number;
  p75: number;
  ratings: { good: number; needsImprovement: number; poor: number };
}

interface PerformanceData {
  metrics: MetricSummary[];
  slowestPages: {
    pathname: string;
    samples: number;
    poorSamples: number;
    lcpP75: number | null;
    inpP75: number | null;
    clsP75: number | null;
  }[];
  devices: { name: string; samples: number; poorSamples: number; poorRate: number }[];
  browsers: { name: string; samples: number; poorSamples: number; poorRate: number }[];
}

const names: Record<string, string> = {
  LCP: 'Largest Contentful Paint',
  INP: 'Interaction to Next Paint',
  CLS: 'Cumulative Layout Shift',
  FCP: 'First Contentful Paint',
  TTFB: 'Time to First Byte',
};

const qualityColumns = [
  { key: 'name', header: 'Name' },
  { key: 'samples', header: 'Samples' },
  { key: 'poorSamples', header: 'Poor' },
  { key: 'poorRate', header: 'Poor %', render: (value: unknown) => `${(value as number).toFixed(1)}%` },
];

function formatMetric(name: string, value: number | null) {
  if (value === null) return '—';
  return name === 'CLS' ? value.toFixed(2) : `${Math.round(value).toLocaleString()} ms`;
}

function Metric({ metric }: { metric: MetricSummary }) {
  const { name, count, p75, average, ratings } = metric;
  return (
    <div className={styles.metric}>
      <dt><strong>{name}</strong> {names[name]}</dt>
      <dd>
        <b>{formatMetric(name, p75)}</b>
        <p>Avg. {formatMetric(name, average)} · {count.toLocaleString()} {count === 1 ? 'sample' : 'samples'}</p>
        <div className={styles.bar} aria-hidden="true">
          <i style={{ flex: ratings.good }} />
          <i style={{ flex: ratings.needsImprovement }} />
          <i style={{ flex: ratings.poor }} />
        </div>
        <div className={styles.values}>
          <span>{ratings.good.toLocaleString()} good</span>
          <span>{ratings.needsImprovement.toLocaleString()} need work</span>
          <span>{ratings.poor.toLocaleString()} poor</span>
        </div>
      </dd>
    </div>
  );
}

export default function PerformancePage() {
  const report = useSiteReport<PerformanceData>('performance');
  const { siteId, data } = report;
  const { selectedSite, canManage } = useDashboard();
  const enabled = selectedSite?.collectWebVitals;

  return (
    <div className="pulse-page">
      <SiteReportHeader title="Performance" description="Web Vitals" range={report} />
      <ReportContent report={report}>
        {data?.metrics.length ? (
          <>
            <section className="pulse-section">
              <h2 className={styles.heading}>75th percentile</h2>
              <p className={styles.hint}>Three out of four samples are at or below the value shown for each metric.</p>
              <dl className={styles.metrics}>
                {data.metrics.map((metric) => <Metric key={metric.name} metric={metric} />)}
              </dl>
            </section>
            <section className="pulse-section">
              <h2 className={styles.heading}>Pages by poor samples</h2>
              <p className={styles.hint}>Core Web Vitals at the 75th percentile. A dash means the page has no samples for that metric.</p>
              <ul className={styles.pages}>
                {data.slowestPages.map((page) => (
                  <li key={page.pathname}>
                    <div>
                      <code>{page.pathname}</code>
                      <p>{page.poorSamples.toLocaleString()} poor out of {page.samples.toLocaleString()} {page.samples === 1 ? 'sample' : 'samples'}</p>
                    </div>
                    <dl>
                      <div><dt>LCP</dt><dd>{formatMetric('LCP', page.lcpP75)}</dd></div>
                      <div><dt>INP</dt><dd>{formatMetric('INP', page.inpP75)}</dd></div>
                      <div><dt>CLS</dt><dd>{formatMetric('CLS', page.clsP75)}</dd></div>
                    </dl>
                  </li>
                ))}
              </ul>
            </section>
            <div className="pulse-report-pair">
              <section>
                <h2 className={styles.heading}>Devices</h2>
                <ReportTable columns={qualityColumns} data={data.devices} label="Web Vitals by device" />
              </section>
              <section>
                <h2 className={styles.heading}>Browsers</h2>
                <ReportTable columns={qualityColumns} data={data.browsers} label="Web Vitals by browser" />
              </section>
            </div>
          </>
        ) : (
          <section className="pulse-overview-state">
            <DashboardIcon name="performance" width={30} height={30} />
            <h2>{enabled ? 'No Web Vitals in this period' : 'Web Vitals are off'}</h2>
            <p>{enabled
              ? 'Choose a longer date range or check that your site uses the latest tracking snippet.'
              : 'Web Vitals measure how quickly the page loads, how it responds to input and how much the layout shifts. Collection is optional for each site.'}</p>
            {canManage && (
              <Link className="pulse-action-button" href={`/settings/sites?${enabled ? 'setup' : 'edit'}=${siteId}`}>
                {enabled ? 'Check tracker setup' : 'Open site settings'} <DashboardIcon name="arrow" />
              </Link>
            )}
          </section>
        )}
      </ReportContent>
    </div>
  );
}
