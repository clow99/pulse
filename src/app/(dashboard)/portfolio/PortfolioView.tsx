import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { projectMonitoringState, type MonitorResult } from './monitoring-state';
import styles from './workspace.module.css';

interface ProjectSummary {
  id: string;
  name: string;
  environments: { services: { sites: { id: string }[]; monitors: MonitorResult[] }[] }[];
  deployments: { version: string | null; commitSha: string | null; source: string }[];
}

interface PortfolioProps {
  projects: ProjectSummary[];
  orgName: string;
  canManage: boolean;
  briefEnabled: boolean;
  brief: { localDate: Date; summary: string } | null;
}

export function PortfolioView({ projects, orgName, canManage, briefEnabled, brief }: PortfolioProps) {
  const rows = projects.map((project) => {
    const services = project.environments.flatMap((environment) => environment.services);
    const monitors = services.flatMap((service) => service.monitors);
    return {
      project,
      health: projectMonitoringState(services),
      services: services.length,
      sites: services.reduce((sum, service) => sum + service.sites.length, 0),
      monitors: monitors.length,
      incidents: monitors.reduce((sum, monitor) => sum + monitor.incidents.length, 0),
    };
  });
  const metrics = [
    { label: 'Active projects', value: rows.length, icon: 'portfolio' },
    { label: 'Linked sites', value: rows.reduce((n, row) => n + row.sites, 0), icon: 'globe' },
    { label: 'Configured monitors', value: rows.reduce((n, row) => n + row.monitors, 0), icon: 'uptime' },
    { label: 'Open incidents', value: rows.reduce((n, row) => n + row.incidents, 0), icon: 'events' },
  ];

  return (
    <div className={`pulse-page ${styles.page}`}>
      <header className="pulse-page-header">
        <div>
          <h1>Portfolio</h1>
          <p className={styles.subtitle}>Project health, releases and monitoring for {orgName}.</p>
        </div>
      </header>
      <dl className={styles.metrics}>
        {metrics.map((metric) => (
          <div key={metric.label}>
            <dt><DashboardIcon name={metric.icon} />{metric.label}</dt>
            <dd>{metric.value.toLocaleString('en-US')}</dd>
          </div>
        ))}
      </dl>

      <section className={styles.section} aria-labelledby="projects-title">
        <h2 id="projects-title" className={styles.heading}>Projects</h2>
        {rows.length ? <ul className={styles.projectGrid}>
          {rows.map(({ project, health, services, monitors, sites, incidents }) => {
            const release = project.deployments[0];
            return (
              <li key={project.id}>
                <Link className={styles.projectCard} href={`/projects/${project.id}`}>
                  <div className={styles.cardTitle}>
                    <span className={styles.icon}><DashboardIcon name="portfolio" /></span>
                    <h3>{project.name}</h3>
                    <DashboardIcon name="arrow" />
                  </div>
                  <div className={styles.cardMeta}>
                    <span className={styles.status} data-tone={health.tone}>{health.label}</span>
                    {incidents > 0 && <span>{incidents} open {incidents === 1 ? 'incident' : 'incidents'}</span>}
                  </div>
                  <dl className={styles.cardStats}>
                    <div><dt>Environments</dt><dd>{project.environments.length}</dd></div>
                    <div><dt>Services</dt><dd>{services}</dd></div>
                    <div><dt>Sites</dt><dd>{sites}</dd></div>
                    <div><dt>Monitors</dt><dd>{monitors}</dd></div>
                  </dl>
                  {release && <p className={styles.release}><span>Latest deployment</span> {release.version || release.commitSha || release.source}</p>}
                </Link>
              </li>
            );
          })}
        </ul> : <div className={styles.empty}>
          <span className={styles.icon}><DashboardIcon name="portfolio" /></span>
          <h3>Your first project starts with a site</h3>
          <p>{canManage ? 'Add a site to create its project, production environment and first HTTP monitor.' : 'An organization owner or admin can add a site to create your first project.'}</p>
          {canManage && <Link className={styles.action} href="/settings/sites">Open site settings <DashboardIcon name="arrow" /></Link>}
        </div>}
      </section>

      <section className={styles.brief} aria-labelledby="brief-title">
        <div className={styles.sectionHeader}>
          <h2 id="brief-title" className={styles.heading}><DashboardIcon name="insights" /> Latest daily brief</h2>
          {brief && <time dateTime={brief.localDate.toISOString().slice(0,10)}>{brief.localDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</time>}
        </div>
        {brief ? <div className={styles.markdown}><ReactMarkdown components={{
          h1: ({ children }) => <h3>{children}</h3>,
          h2: ({ children }) => <h3>{children}</h3>,
        }}>{brief.summary}</ReactMarkdown></div> : <p>{briefEnabled ? 'Your first brief will appear after the scheduled job summarizes a completed day.' : 'Daily briefs are turned off for this organization.'}</p>}
        {!brief && canManage && <Link className={styles.textLink} href="/settings#brief-heading">Brief settings <DashboardIcon name="arrow" /></Link>}
      </section>
    </div>
  );
}
