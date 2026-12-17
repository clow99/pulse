import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import { z } from 'zod';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import type { ProjectRow } from './portfolio-data';
import { ProjectBrowser } from './ProjectBrowser';
import { RefreshStatus } from './RefreshStatus';
import styles from './workspace.module.css';

interface PortfolioProps {
  rows: ProjectRow[];
  asOf: number;
  orgName: string;
  canManage: boolean;
  briefEnabled: boolean;
  brief: { localDate: Date; summary: string; evidence: unknown } | null;
}

const briefEvidence = z.object({
  projects: z.array(z.object({ visitors: z.number(), pageviews: z.number(), events: z.number(), pageCountSites: z.number().optional() })),
});

function DailyBrief({ brief, briefEnabled, canManage }: Pick<PortfolioProps, 'brief' | 'briefEnabled' | 'canManage'>) {
  if (!brief) return (
    <div className={styles.briefNotice}>
      <DashboardIcon name="insights" />
      <span>{briefEnabled ? 'Your first daily brief will appear after a full day of reporting.' : 'Daily briefs are off.'}</span>
      {canManage && <Link href="/settings#brief-heading" className={styles.textLink}>Brief settings</Link>}
    </div>
  );
  const { data } = briefEvidence.safeParse(brief.evidence);
  const totals = data?.projects.reduce((sum, row) => ({
    visitors: sum.visitors + row.visitors,
    pageviews: sum.pageviews + row.pageviews,
    events: sum.events + row.events,
  }), { visitors: 0, pageviews: 0, events: 0 });
  const day = brief.localDate.toISOString().slice(0, 10);
  const date = brief.localDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const summary = brief.summary.replace(/^# Daily brief — \d{4}-\d{2}-\d{2}\s*/, '');
  return (
    <details className={styles.brief}>
      <summary>
        <strong><DashboardIcon name="insights" /> Daily brief</strong>
        <time dateTime={day}>{date}</time>
        {totals && <span className={styles.briefNumbers}>
          <span><b>{totals.visitors.toLocaleString('en-US')}</b> {data?.projects.some(p => p.pageCountSites) ? 'tracked ' : ''}{totals.visitors === 1 ? 'visitor' : 'visitors'}</span>
          <span><b>{totals.pageviews.toLocaleString('en-US')}</b> {totals.pageviews === 1 ? 'pageview' : 'pageviews'}</span>
          <span><b>{totals.events.toLocaleString('en-US')}</b> {totals.events === 1 ? 'event' : 'events'}</span>
        </span>}
        <DashboardIcon name="chevronDown" />
      </summary>
      <div className={styles.markdown}>
        <ReactMarkdown components={{
          h1: ({ children }) => <h2>{children}</h2>,
          h2: ({ children }) => <h2>{children}</h2>,
        }}>{summary}</ReactMarkdown>
        {canManage && <Link className={styles.textLink} href="/settings#brief-heading">Brief settings <DashboardIcon name="arrow" /></Link>}
      </div>
    </details>
  );
}

export function PortfolioView({ rows, asOf, orgName, canManage, briefEnabled, brief }: PortfolioProps) {
  const healthy = rows.filter((row) => row.health.tone === 'healthy').length;
  const sites = rows.reduce((n, row) => n + row.domains.length, 0);
  const views = rows.reduce((n, row) => n + row.views, 0);
  const monitors = rows.reduce((n, row) => n + row.monitors, 0);
  const enabled = rows.reduce((n, row) => n + row.enabled, 0);
  const incidents = rows.reduce((n, row) => n + row.incidents, 0);
  const failing = rows.filter((row) => row.health.tone === 'alert').length;
  return (
    <div className={`pulse-page ${styles.page}`}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Portfolio</h1>
          <p className={styles.subtitle}>Site health and activity across <strong>{orgName}</strong></p>
        </div>
        <div className={styles.actions}>
          <RefreshStatus />
          {canManage && <Link className="pulse-action-button primary" href="/settings/sites?add=1"><DashboardIcon name="plus" /> Add site</Link>}
        </div>
      </header>

      {rows.length ? <>
        <section className={styles.summary} aria-label="Workspace summary">
          <dl className={styles.metrics}>
            <div>
              <dt><DashboardIcon name="portfolio" /> Active projects</dt>
              <dd>{rows.length}<small>{healthy} healthy</small></dd>
              <svg className={styles.ring} viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="17" />
                <circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${healthy / rows.length * 100} 100`} />
                {healthy === rows.length && <path d="m13 20 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
            </div>
            <div>
              <dt><DashboardIcon name="globe" /> Linked sites</dt>
              <dd>{sites}<small>{views.toLocaleString('en-US')} {views === 1 ? 'view' : 'views'} in 24h</small></dd>
            </div>
            <div>
              <dt><DashboardIcon name="uptime" /> Monitors</dt>
              <dd>{monitors}<small>{enabled === monitors && monitors > 0 ? 'All enabled' : `${enabled} enabled`}</small></dd>
            </div>
            <div data-alert={incidents > 0 || failing > 0}>
              <dt><DashboardIcon name="events" /> Open incidents</dt>
              <dd>{incidents}<small>{failing ? `${failing} ${failing === 1 ? 'project needs' : 'projects need'} attention` : 'No open incidents'}</small></dd>
            </div>
          </dl>
          <DailyBrief brief={brief} briefEnabled={briefEnabled} canManage={canManage} />
        </section>
        <ProjectBrowser rows={rows} asOf={asOf} />
      </> : <section className={styles.empty}>
        <span className={styles.icon}><DashboardIcon name="portfolio" /></span>
        <h2>Your first project starts with a site</h2>
        <p>{canManage ? 'Add a site to create its project, production environment and first HTTP monitor.' : 'An organization owner or admin can add your first site.'}</p>
        {canManage && <Link className={styles.textLink} href="/settings/sites">Open site settings <DashboardIcon name="arrow" /></Link>}
      </section>}
    </div>
  );
}
