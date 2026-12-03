import Link from 'next/link';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { ProjectMonitorManager } from '@/components/dashboard/ProjectMonitorManager';
import { projectMonitoringState, type MonitorResult } from '../../portfolio/monitoring-state';
import styles from '../../portfolio/workspace.module.css';

interface ProjectMonitor extends MonitorResult {
  id: string;
  name: string;
  type: 'http' | 'heartbeat' | 'ssl_expiry' | 'domain_expiry';
  checks: { checkedAt: Date; isUp: boolean }[];
}

interface ProjectDetail {
  name: string;
  description: string | null;
  environments: {
    id: string;
    name: string;
    services: {
      id: string;
      name: string;
      kind: string;
      sites: { id: string; domain: string; active: boolean }[];
      monitors: ProjectMonitor[];
    }[];
  }[];
  deployments: {
    id: string;
    version: string | null;
    commitSha: string | null;
    source: string;
    deployedAt: Date;
    status: string;
  }[];
}

const monitorTypes = { http: 'HTTP', heartbeat: 'Heartbeat', ssl_expiry: 'SSL expiry', domain_expiry: 'Domain expiry' };
const displayTime = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short',
});

function MonitorRow({ monitor }: { monitor: ProjectMonitor }) {
  const check = monitor.checks[0];
  const result = !monitor.enabled ? ['Paused', 'neutral'] : !check ? ['Awaiting first check', 'pending'] : check.isUp ? ['Passing', 'healthy'] : ['Failing', 'alert'];
  return (
    <li className={styles.monitorRow}>
      <div>
        <strong>{monitor.name}</strong>
        <small>{monitorTypes[monitor.type]}{check && <> · <time dateTime={check.checkedAt.toISOString()}>{displayTime.format(check.checkedAt)}</time></>}</small>
      </div>
      <div className={styles.monitorResult}>
        <span className={styles.status} data-tone={result[1]}>{result[0]}</span>
        {monitor.incidents.length > 0 && <small className={styles.incident}>{monitor.incidents.length} open {monitor.incidents.length === 1 ? 'incident' : 'incidents'}</small>}
      </div>
    </li>
  );
}

export function ProjectDetailView({ project, canManage }: { project: ProjectDetail; canManage: boolean }) {
  const services = project.environments.flatMap((environment) => environment.services);
  const options = project.environments.flatMap((environment) => environment.services.map((service) => ({
    id: service.id, name: service.name, environment: environment.name,
  })));
  const health = projectMonitoringState(services);
  return (
    <div className={`pulse-page ${styles.page}`}>
      <Link className={styles.backLink} href="/portfolio"><DashboardIcon name="arrow" /> Portfolio</Link>
      <header className="pulse-page-header">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className={styles.subtitle}>{project.description}</p>}
        </div>
        <span className={styles.status} data-tone={health.tone}>{health.label}</span>
      </header>

      <section aria-labelledby="environments-title">
        <div className={styles.sectionHeader}>
          <h2 id="environments-title" className={styles.heading}>Environments</h2>
          {canManage && services.length > 0 && <a className={styles.textLink} href="#monitor-setup">Add monitor <DashboardIcon name="arrow" /></a>}
        </div>
        {project.environments.length === 0 && <p className={styles.emptyNote}>No environments have been added to this project.</p>}
        <div className={styles.environments}>
          {project.environments.map((environment) => (
            <section className={styles.environment} key={environment.id}>
              <div className={styles.environmentTitle}>
                <span className={styles.icon}><DashboardIcon name="technology" /></span>
                <h3>{environment.name}</h3>
                <span>{environment.services.length} {environment.services.length === 1 ? 'service' : 'services'}</span>
              </div>
              {environment.services.length === 0 && <p className={styles.emptyNote}>This environment has no services yet.</p>}
              {environment.services.map((service) => (
                <div key={service.id} className={styles.service}>
                  <div className={styles.serviceTitle}>
                    <h4>{service.name}</h4><span>{service.kind === 'api' ? 'API' : service.kind}</span>
                  </div>
                  {service.sites.length > 0 && <ul className={styles.siteLinks}>
                    {service.sites.map((site) => <li key={site.id}>{site.active ? (
                      <Link href={`/overview?siteId=${site.id}`} className={styles.textLink}>
                        <DashboardIcon name="globe" /> {site.domain} analytics <DashboardIcon name="arrow" />
                      </Link>
                    ) : <span>{site.domain} · Inactive site</span>}</li>)}
                  </ul>}
                  {service.monitors.length ? <ul className={styles.monitors} aria-label={`Monitors for ${service.name}`}>
                    {service.monitors.map((monitor) => <MonitorRow key={monitor.id} monitor={monitor} />)}
                  </ul> : <p className={styles.serviceNote}>No monitors configured.</p>}
                </div>
              ))}
            </section>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="deployments-title">
        <h2 id="deployments-title" className={styles.heading}>Recent deployments</h2>
        {project.deployments.length ? <ul className={styles.deployments}>
          {project.deployments.map((deployment) => (
            <li key={deployment.id}>
              <strong>{deployment.version || deployment.commitSha || deployment.source}</strong>
              <span className={styles.deploymentStatus}>{deployment.status.replaceAll('_', ' ')}</span>
              <time dateTime={deployment.deployedAt.toISOString()}>{displayTime.format(deployment.deployedAt)}</time>
            </li>
          ))}
        </ul> : <p className={styles.emptyNote}>No deployments have been recorded for this project.</p>}
      </section>

      {canManage && options.length > 0 && <section id="monitor-setup" className={styles.section} aria-label="Monitor setup">
        <ProjectMonitorManager services={options} />
      </section>}
    </div>
  );
}
