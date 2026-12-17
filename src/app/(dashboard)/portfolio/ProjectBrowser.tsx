'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { SiteMark } from '@/components/dashboard/SiteMark';
import { matchingProjects, type ProjectRow, type HealthTone } from './portfolio-data';
import { CheckStrip } from './CheckStrip';
import styles from './workspace.module.css';

const filters = {
  all: 'All statuses',
  alert: 'Attention',
  pending: 'Pending',
  neutral: 'Inactive',
  healthy: 'Healthy',
};
type Filter = keyof typeof filters;

function elapsed(ms: number) {
  if (ms < 60_000) return 'Just now';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ago`;
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)}h ago`;
  return `${Math.floor(ms / 86_400_000)}d ago`;
}

function ProjectCard({ row, asOf }: { row: ProjectRow; asOf: number }) {
  const href = `/projects/${row.id}${row.siteId ? `?siteId=${row.siteId}` : ''}`;
  const extra = row.domains.length - 1;
  const date = row.lastChecked ? new Date(row.lastChecked).toISOString() : null;
  const passed = row.checks.filter((check) => check.isUp).length;
  const release = row.release && `Latest deployment · ${row.release.name} · ${row.release.status.replaceAll('_', ' ')}`;
  return (
    <li className={styles.projectCard} data-tone={row.health.tone}>
      <div className={styles.identity}>
        <SiteMark name={row.name} domain={row.domain} />
        <div>
          <h3><Link href={href} prefetch={false}>{row.name}</Link></h3>
          <p title={row.domains.join(', ')}>
            {row.domain || 'No linked sites'}{extra > 0 && ` +${extra}`}
          </p>
        </div>
      </div>
      <div className={styles.health}>
        <span className={styles.status} data-tone={row.health.tone}>{row.health.label}</span>
        {row.incidents > 0 && <span className={styles.incident}>{row.incidents} open</span>}
      </div>
      <div className={styles.timeline}>
        {row.checks.length ? <>
          <div className={styles.checkMeta}>
            <span>{passed}/{row.checks.length} passed</span>
            {row.responseTime !== null && <strong title="Latest response time">{row.responseTime.toLocaleString('en-US')} ms</strong>}
            {date && <time dateTime={date} title={date}>{elapsed(asOf - row.lastChecked!)}</time>}
          </div>
          <CheckStrip checks={row.checks} />
        </> : <p>{row.enabled ? 'Waiting for the first result' : row.monitors ? 'No active monitors' : 'No monitors configured'}</p>}
      </div>
      <div className={styles.cardFooter}>
        {row.siteId ? <>
          <Link href={`/overview?siteId=${row.siteId}`} prefetch={false} aria-label={`Analytics for ${row.name}`}>
            <DashboardIcon name="analytics" />Analytics
          </Link>
          <Link href={`/uptime?siteId=${row.siteId}`} prefetch={false} aria-label={`Uptime for ${row.name}`}>
            <DashboardIcon name="uptime" />Uptime
          </Link>
        </> : <span>{row.activeSites > 1 ? `${row.activeSites} active sites` : row.domains.length ? 'Inactive sites' : `${row.services} ${row.services === 1 ? 'service' : 'services'}`}</span>}
        {release && <span className={styles.release} title={release} aria-label={release} role="img">
          <DashboardIcon name="release" /><span>{row.release?.name}</span>
        </span>}
        <DashboardIcon name="arrowUpRight" />
      </div>
    </li>
  );
}

export function ProjectBrowser({ rows, asOf }: { rows: ProjectRow[]; asOf: number }) {
  const params = useSearchParams();
  const list = params.get('view') === 'list';
  const [search, setSearch] = useState('');
  const [tone, setTone] = useState<Filter>('all');
  const matches = matchingProjects(rows, search, tone);
  const counts: Record<HealthTone, number> = { healthy: 0, alert: 0, pending: 0, neutral: 0 };
  for (const row of rows) counts[row.health.tone]++;
  function changeView(next: 'list' | 'grid') {
    const url = new URL(window.location.href);
    if (next === 'list') url.searchParams.set('view', next);
    else url.searchParams.delete('view');
    window.history.replaceState(null, '', url);
  }

  return (
    <section className={styles.projects} aria-labelledby="projects-title">
      <div className={styles.toolbar}>
        <h2 className={styles.heading} id="projects-title">Projects <span role="status" aria-label="Matching projects">{matches.length}</span></h2>
        <label className={styles.search}>
          <DashboardIcon name="search" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder="Search projects or domains" aria-label="Search projects or domains" />
        </label>
        <label className={styles.filter}>
          <DashboardIcon name="filter" />
          <select aria-label="Filter by project health" value={tone} onChange={(event) => setTone(event.target.value as Filter)}>
            {(Object.keys(filters) as Filter[]).map((key) => (
              <option key={key} value={key}>{filters[key]}{key === 'all' ? '' : ` (${counts[key]})`}</option>
            ))}
          </select>
          <DashboardIcon name="chevronDown" />
        </label>
        <div className={styles.viewButtons} role="group" aria-label="Project layout">
          <button type="button" aria-pressed={!list} aria-label="Grid view" title="Grid view" onClick={() => changeView('grid')}><DashboardIcon name="portfolio" /></button>
          <button type="button" aria-pressed={list} aria-label="List view" title="List view" onClick={() => changeView('list')}><DashboardIcon name="list" /></button>
        </div>
      </div>
      {matches.length ? (
        <ul className={styles.projectGrid} data-layout={list ? 'list' : 'grid'}>
          {matches.map((row) => <ProjectCard key={row.id} row={row} asOf={asOf} />)}
        </ul>
      ) : <div className={styles.empty}>
        <DashboardIcon name="search" />
        <h3>No matching projects</h3>
        <p>Try another name, domain or status.</p>
        <button className="pulse-action-button" onClick={() => { setSearch(''); setTone('all'); }}>Clear filters</button>
      </div>}
    </section>
  );
}
