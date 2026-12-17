'use client';

import { useId, useRef, useState } from 'react';
import { DEMO_SNAPSHOT, DEMO_VIEWS } from '@/lib/demo-data';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { SiteMark } from '@/components/dashboard/SiteMark';
import styles from './landing.module.css';

const tourViews = [...DEMO_VIEWS, 'portfolio'] as const;
const views = {
  overview: 'Overview',
  acquisition: 'Acquisition',
  uptime: 'Uptime',
  portfolio: 'Portfolio',
};

const format = (value: number) => value.toLocaleString('en-US');

export function ProductTour() {
  const id = useId();
  const [view, setView] = useState<(typeof tourViews)[number]>('overview');
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  function activate(index: number) {
    setView(tourViews[index]);
    tabs.current[index]?.focus();
  }

  return (
    <section
      id="product"
      className={styles.previewFrame}
      aria-label="Interactive product preview"
      tabIndex={-1}
    >
      <div className={styles.previewChrome}>
        <span>
          <DashboardIcon name={view === 'portfolio' ? 'portfolio' : 'globe'} width={15} height={15} />
          {view === 'portfolio' ? 'All sites' : DEMO_SNAPSHOT.site.domain}
        </span>
        <span className={styles.sampleLabel}>Sample data</span>
      </div>
      <div className={styles.tourTabs} role="tablist" aria-label="Explore Pulse reports">
        {tourViews.map((key, index) => (
          <button
            key={key}
            ref={(element) => {
              tabs.current[index] = element;
            }}
            id={`${id}-${key}-tab`}
            role="tab"
            type="button"
            aria-selected={view === key}
            aria-controls={`${id}-${key}-panel`}
            tabIndex={view === key ? 0 : -1}
            onClick={() => setView(key)}
            onKeyDown={(event) => {
              let next: number;
              if (event.key === 'ArrowRight') next = (index + 1) % tourViews.length;
              else if (event.key === 'ArrowLeft')
                next = (index - 1 + tourViews.length) % tourViews.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = tourViews.length - 1;
              else return;
              event.preventDefault();
              activate(next);
            }}
          >
            {views[key]}
          </button>
        ))}
      </div>
      {tourViews.map((key) => (
        <div
          key={key}
          id={`${id}-${key}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-${key}-tab`}
          hidden={view !== key}
          className={styles.previewContent}
          tabIndex={0}
        >
          {key === 'overview' && <TrafficPreview />}
          {key === 'acquisition' && <AcquisitionPreview />}
          {key === 'uptime' && <UptimePreview />}
          {key === 'portfolio' && <PortfolioPreview onViewUptime={() => activate(tourViews.indexOf('uptime'))} />}
        </div>
      ))}
    </section>
  );
}

// The public tour uses only fictional sites, including its portfolio.
const sampleProjects = [
  { ...DEMO_SNAPSHOT.site, uptime: DEMO_SNAPSHOT.uptime.uptimePercentage, response: DEMO_SNAPSHOT.uptime.averageResponseTime },
  { name: 'Documentation', domain: 'docs.example', uptime: 100, response: 96 },
  { name: 'Store', domain: 'store.example', uptime: 100, response: 212 },
];

function PortfolioPreview({ onViewUptime }: { onViewUptime: () => void }) {
  return (
    <>
      <ReportHeader title="Project health" />
      <div className={styles.featuredMetric}>
        <strong>{sampleProjects.length} sites</strong>
        <span className={styles.change}><DashboardIcon name="check" /> All healthy</span>
      </div>
      <ul className={styles.sampleProjects}>
        {sampleProjects.map(({ name, domain, uptime, response }) => (
          <li key={domain}>
            <SiteMark name={name} domain={domain} />
            <div><strong>{name}</strong><span>{domain}</span></div>
            <div><strong>{uptime}% uptime</strong><span>{response} ms avg.</span></div>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.incidentLink} onClick={onViewUptime}>
        <DashboardIcon name="uptime" />
        <span>Review the July 8 interruption on {DEMO_SNAPSHOT.site.domain}</span>
        <DashboardIcon name="arrow" />
      </button>
    </>
  );
}

function ReportHeader({ title }: { title: string }) {
  return (
    <div className={styles.reportHeader}>
      <h2>{title}</h2>
      <span>{DEMO_SNAPSHOT.period}</span>
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className={styles.reportMetric}>
      <dt>{label}</dt>
      <dd>{value}</dd>
      {detail && <dd className={styles.metricDetail}>{detail}</dd>}
    </div>
  );
}

const series = ['pageviews', 'visitors'] as const;

// A monotone cubic keeps each daily high and low at the measured value.
function trafficPath(values: number[], x: (index: number) => number) {
  const slopes = values.slice(1).map((y, i) => y - values[i]);
  const tangents = values.map((_, i) => {
    const before = slopes[i - 1] ?? slopes[i];
    const after = slopes[i] ?? before;
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  });
  return values.slice(1).reduce((path, y, i) => {
    const step = (x(i + 1) - x(i)) / 3;
    return path + ` C${x(i) + step} ${values[i] + tangents[i] / 3} ${x(i + 1) - step} ${y - tangents[i + 1] / 3} ${x(i + 1)} ${y}`;
  }, `M${x(0)} ${values[0]}`);
}

function TrafficPreview() {
  const id = useId();
  const [visible, setVisible] = useState({ visitors: true, pageviews: true });
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const data = DEMO_SNAPSHOT.overview.traffic;
  const active = activeDay === null ? undefined : data[activeDay];
  const max =
    Math.ceil(
      Math.max(
        ...data.flatMap((point) => series.filter((key) => visible[key]).map((key) => point[key])),
      ) / 1000,
    ) * 1000;
  const getX = (index: number) => 1 + (index * 518) / (data.length - 1);
  const getY = (value: number) => 116 - (value / max) * 110;
  const path = (key: (typeof series)[number]) =>
    trafficPath(data.map((point) => getY(point[key])), getX);

  return (
    <>
      <h2 className={styles.metricCaption}>Unique visitors</h2>
      <div className={styles.featuredMetric}>
        <strong>{DEMO_SNAPSHOT.overview.metrics[0].value}</strong>
        <span className={styles.change} aria-label="Up 18.6 percent versus prior period">
          ↗ 18.6%
        </span>
      </div>
      <figure className={styles.trafficFigure}>
        <div className={styles.chartHeader}>
          <span>{DEMO_SNAPSHOT.period}</span>
          <div className={styles.chartControls} role="group" aria-label="Chart series">
            {series.map((key) => {
              const other = key === 'visitors' ? 'pageviews' : 'visitors';
              return (
                <button
                  type="button"
                  key={key}
                  aria-pressed={visible[key]}
                  aria-label={`Show ${key}`}
                  disabled={visible[key] && !visible[other]}
                  onClick={() => setVisible({ ...visible, [key]: !visible[key] })}
                >
                  <i aria-hidden="true" />
                  {key === 'visitors' ? 'Visitors' : 'Pageviews'}
                </button>
              );
            })}
          </div>
        </div>
        <div className={styles.chartBody}>
          <div className={styles.chartScale} aria-hidden="true">
            {[max, max / 2, 0].map((value) => (
              <span key={value}>{format(value)}</span>
            ))}
          </div>
          <div className={styles.chartPlot}>
            <svg
              className={styles.trafficChart}
              viewBox="0 0 520 120"
              preserveAspectRatio="none"
              role="img"
              aria-label="Daily visitors and pageviews for July 1–14, 2026. Explore a day with the chart slider."
            >
              <defs>
                <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--pulse-pageviews)" stopOpacity=".38" />
                  <stop offset="1" stopColor="var(--pulse-pageviews)" stopOpacity=".01" />
                </linearGradient>
              </defs>
              {[6, 61, 116].map((y) => (
                <line
                  key={y}
                  x1="0"
                  x2="520"
                  y1={y}
                  y2={y}
                  stroke="var(--pulse-bg-hover)"
                />
              ))}
              {visible.pageviews && (
                <path
                  d={`${path('pageviews')} V116 H1 Z`}
                  fill={`url(#${id}-fill)`}
                />
              )}
              {series
                .filter((key) => visible[key])
                .map((key) => (
                  <path
                    key={key}
                    d={path(key)}
                    fill="none"
                    stroke={`var(--pulse-${key})`}
                    strokeWidth="2.35"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                  />
                ))}
              {visible.pageviews && (
                <circle cx={getX(data.length - 1)} cy={getY(data[data.length - 1].pageviews)} r="2.6" fill="var(--pulse-pageviews)" />
              )}
              {visible.visitors && data.map((point, index) => (
                <circle key={point.label} cx={getX(index)} cy={getY(point.visitors)} r="2.2" fill="var(--pulse-visitors)" />
              ))}
              {activeDay !== null && active && (
                <g>
                  <line
                    x1={getX(activeDay)}
                    x2={getX(activeDay)}
                    y1="0"
                    y2="116"
                    stroke="var(--pulse-text-muted)"
                    strokeDasharray="3 3"
                  />
                  {series
                    .filter((key) => visible[key])
                    .map((key) => (
                      <circle
                        key={key}
                        cx={getX(activeDay)}
                        cy={getY(active[key])}
                        r="3"
                        fill={`var(--pulse-${key})`}
                      />
                    ))}
                </g>
              )}
            </svg>
            <input
              type="range"
              min={0}
              max={data.length - 1}
              value={activeDay ?? data.length - 1}
              aria-label="Explore daily traffic"
              aria-valuetext={
                active
                  ? `${active.label}, ${format(active.visitors)} visitors and ${format(active.pageviews)} pageviews`
                  : 'July 14'
              }
              onChange={(event) => setActiveDay(Number(event.target.value))}
              onFocus={() => setActiveDay((day) => day ?? data.length - 1)}
              onBlur={() => setActiveDay(null)}
              onPointerMove={(event) => {
                if (event.pointerType !== 'mouse') return;
                const { left, width } = event.currentTarget.getBoundingClientRect();
                setActiveDay(
                  Math.min(
                    data.length - 1,
                    Math.max(0, Math.round(((event.clientX - left) / width) * (data.length - 1))),
                  ),
                );
              }}
              onPointerLeave={(event) => {
                if (document.activeElement !== event.currentTarget) setActiveDay(null);
              }}
            />
          </div>
        </div>
        <figcaption className={styles.chartTicks}>
          {active ? (
            <span>
              {active.label} · {format(active.visitors)} visitors · {format(active.pageviews)}{' '}
              pageviews
            </span>
          ) : (
            <>
              <span>Jul 1</span>
              <span>Jul 7</span>
              <span>Jul 14</span>
            </>
          )}
        </figcaption>
      </figure>
      <dl className={styles.reportMetrics}>
        {DEMO_SNAPSHOT.overview.metrics.slice(1).map((metric) => (
          <Metric key={metric.label} label={metric.label === 'Tracked events' ? 'Events' : metric.label} value={metric.value} />
        ))}
      </dl>
    </>
  );
}

function AcquisitionPreview() {
  const { aiSources, sources } = DEMO_SNAPSHOT.acquisition;
  const aiVisitors = aiSources.reduce((sum, source) => sum + source.visitors, 0);
  const conversions = aiSources.reduce((sum, source) => sum + source.conversions, 0);
  const revenue = aiSources.reduce((sum, source) => sum + source.revenue, 0);
  return (
    <>
      <ReportHeader title="Acquisition" />
      <div className={styles.featuredMetric}>
        <strong>{format(aiVisitors)}</strong>
      </div>
      <p className={styles.metricCaption}>Visitors from AI assistants</p>
      <div className={styles.sourceRows} aria-label="Visitor share by channel">
        {sources.map((source) => (
          <div className={styles.sourceRow} key={source.label}>
            <span>{source.label}</span>
            <div className={styles.sourceTrack} aria-hidden="true">
              <i style={{ width: `${(source.visitors / sources[0].visitors) * 100}%` }} />
            </div>
            <b>{source.percentage.toFixed(1)}%</b>
          </div>
        ))}
      </div>
      <dl className={styles.reportMetrics}>
        <Metric label="Total visitors" value={format(DEMO_SNAPSHOT.acquisition.totalVisitors)} />
        <Metric label="AI conversions" value={String(conversions)} />
        <Metric label="AI revenue" value={`$${format(revenue)}`} />
      </dl>
      <details className={styles.reportDetails}>
        <summary>View AI referral sources</summary>
        <p>{DEMO_SNAPSHOT.overview.insight.title}.</p>
        <ul>
          {aiSources.map((source) => (
            <li key={source.label}>
              <span>{source.label}</span>
              <b>{format(source.visitors)} visitors</b>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

function UptimePreview() {
  const uptime = DEMO_SNAPSHOT.uptime;
  return (
    <>
      <ReportHeader title="Site availability" />
      <div className={styles.featuredMetric}>
        <strong>{uptime.uptimePercentage}%</strong>
      </div>
      <p className={styles.metricCaption}>Uptime over this period</p>
      <figure className={styles.uptimeFigure}>
        <figcaption>Daily availability</figcaption>
        <div className={styles.uptimeTimeline} aria-hidden="true">
          {uptime.timeline.map((day) => (
            <i
              key={day.label}
              data-incident={day.uptime < 100}
              title={`${day.label}: ${day.uptime}% uptime`}
            />
          ))}
        </div>
        <div className={styles.chartTicks}>
          <span>Jul 1</span>
          <span>Jul 7</span>
          <span>Jul 14</span>
        </div>
        {uptime.timeline.filter((day) => day.uptime < 100).map((day) => (
          <details key={day.label} className={styles.incidentDetail}>
            <summary>{day.label} · Interrupted service</summary>
            <dl className={styles.incidentMetrics}>
              <div><dt>Availability</dt><dd>{day.uptime}%</dd></div>
              <div><dt>Response time</dt><dd>{day.responseTime} ms</dd></div>
            </dl>
          </details>
        ))}
      </figure>
      <dl className={styles.reportMetrics}>
        <Metric label="Avg. response" value={`${uptime.averageResponseTime} ms`} />
        <Metric label="Checks" value={format(uptime.totalChecks)} />
        <Metric label="At snapshot" value="Online" />
      </dl>
      <details className={styles.reportDetails}>
        <summary>View recent checks</summary>
        <ul>
          {uptime.recentChecks.map((check) => (
            <li key={check.checkedAt}>
              <span>{check.checkedAt}</span>
              <b>
                {check.responseTime} ms · HTTP {check.statusCode}
              </b>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
