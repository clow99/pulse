'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { SiteMark } from '@/components/dashboard/SiteMark';
import type { SiteWithStats } from '@/types';
import { AddSite } from './AddSite';
import { ManageSite } from './ManageSite';
import { SiteSetup } from './SiteSetup';
import styles from './sites.module.css';

export type DirectorySite = Omit<SiteWithStats, 'token'> & { projectId: string | null; countedPaths?: number };
type Action = { type: 'add' } | { type: 'setup' | 'edit'; id: string };

export function SiteDirectory({ sites, role, orgId }: {
  sites: DirectorySite[];
  role: 'owner' | 'admin' | 'viewer';
  orgId: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [message, setMessage] = useState('');
  const [refreshing, startTransition] = useTransition();
  const [action, setAction] = useState<Action | null>(null);
  const canManage = role === 'owner' || role === 'admin';
  const setup = params.get('setup');
  const edit = params.get('edit');
  const requested: Action | null = setup ? { type: 'setup', id: setup }
    : edit ? { type: 'edit', id: edit } : params.get('add') === '1' ? { type: 'add' } : null;
  const current = canManage ? action ?? requested : null;
  const target = current && current.type !== 'add' ? sites.find((site) => site.id === current.id) : null;
  const active = sites.filter((site) => site.active);
  const receiving = active.filter((site) => site.pageviewCount > 0).length;
  const matches = sites.filter((site) =>
    `${site.name} ${site.domain}`.toLowerCase().includes(search.trim().toLowerCase())
    && (filter === 'all' || (filter === 'paused' ? !site.active : site.active && (filter === 'views' ? site.pageviewCount > 0 : !site.pageviewCount))));
  const refresh = () => startTransition(() => router.refresh());

  function close() {
    setAction(null);
    if (requested) {
      const url = new URL(window.location.href);
      url.searchParams.delete('add');
      url.searchParams.delete('setup');
      url.searchParams.delete('edit');
      window.history.replaceState(null, '', url);
    }
  }
  function saved(text: string) {
    close();
    setMessage(text);
    setSearch('');
    setFilter('all');
    refresh();
  }

  return (
    <div className={`pulse-page ${styles.page}`}>
      <header className={styles.header}>
        <h1>Sites</h1>
        <div className={styles.actions}>
          <button type="button" className="pulse-icon-button" aria-label="Refresh sites" title="Refresh sites" onClick={refresh} disabled={refreshing}><DashboardIcon name="refresh" /></button>
          {canManage && <button className="pulse-action-button primary" type="button" onClick={() => setAction({ type: 'add' })}><DashboardIcon name="plus" /> Add site</button>}
        </div>
        <p>Pageviews over the last 30 days. Uptime checks run independently of the tracker.</p>
      </header>
      {message && <div role="status" className={styles.feedback}><DashboardIcon name="check" /> {message}
        <button type="button" aria-label="Dismiss message" onClick={() => setMessage('')}><DashboardIcon name="close" /></button>
      </div>}
      {current && current.type !== 'add' && !target && <div className="pulse-report-notice" role="alert">This site is unavailable in the current workspace.<button onClick={close}>Dismiss</button></div>}
      <div className={styles.directory} aria-busy={refreshing}>
        <div className={styles.controls}>
          <label className={styles.search}>
            <DashboardIcon name="search" />
            <input type="search" aria-label="Find sites" placeholder="Search sites or domains" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select aria-label="Filter by tracking activity" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All sites ({sites.length})</option>
            <option value="views">With views ({receiving})</option>
            <option value="quiet">No views ({active.length - receiving})</option>
            <option value="paused">Paused ({sites.length - active.length})</option>
          </select>
          <span role="status">{matches.length} of {sites.length} sites</span>
        </div>
        {matches.length ? <>
          <div className={styles.labels} aria-hidden="true">
            <span>Website</span><span>Pageviews</span><span>Collection</span><span>Monitors</span><span>Actions</span>
          </div>
          <ul className={styles.sites}>
            {matches.map((site) => {
              const href = site.projectId ? `/projects/${site.projectId}${site.active ? `?siteId=${site.id}` : ''}` : null;
              const count = site.monitors?.length ?? 0;
              return <li key={site.id} className={styles.row}>
                <div className={styles.identity}>
                  <SiteMark name={site.name} domain={site.domain} />
                  <div>
                    <h2>{href ? <Link prefetch={false} href={href}>{site.name}</Link> : site.name}</h2>
                    <span>{site.domain}</span>
                  </div>
                </div>
                <div className={styles.volume}>
                  <strong>{site.pageviewCount.toLocaleString('en-US')}<span> {site.pageviewCount === 1 ? 'view' : 'views'}</span></strong>
                  {!site.active && <span>Paused</span>}
                </div>
                <span className={styles.vitals} data-on={site.active} title={site.countedPaths ? 'Server-side page counts only' : 'Browser tracker'}>
                  {site.countedPaths ? 'Server' : site.collectWebVitals ? 'Browser + vitals' : 'Browser'}
                </span>
                <span className={styles.coverage}><DashboardIcon name="uptime" />{count} <span>enabled</span><span>{count === 1 ? 'monitor' : 'monitors'}</span></span>
                <div className={styles.rowActions}>
                  {site.active && <Link href={`/overview?siteId=${site.id}`} prefetch={false} aria-label={`Analytics for ${site.name}`}><DashboardIcon name="analytics" />Analytics</Link>}
                  {canManage && <>
                    <button type="button" aria-label={`Set up ${site.name}`} onClick={() => setAction({ type: 'setup', id: site.id })}>Setup</button>
                    <button type="button" aria-label={`Manage ${site.name}`} onClick={() => setAction({ type: 'edit', id: site.id })}>Manage</button>
                  </>}
                </div>
              </li>;
            })}
          </ul>
        </> : <div className={styles.empty}>
          <DashboardIcon name="globe" width={28} height={28} />
          <h2>{sites.length ? 'No sites match these filters' : 'No sites yet'}</h2>
          {sites.length ? <button type="button" className="pulse-action-button" onClick={() => { setSearch(''); setFilter('all'); }}>Clear filters</button>
            : <p>{canManage ? 'Add your first domain to start checking availability.' : 'Ask an owner or admin to add the first site.'}</p>}
        </div>}
      </div>
      {current?.type === 'add' && <AddSite orgId={orgId} sites={sites} onSaved={saved} onClose={close} />}
      {current?.type === 'setup' && target && <SiteSetup key={target.id} site={target} onClose={close} />}
      {current?.type === 'edit' && target && <ManageSite site={target} canDelete={role === 'owner'} onSaved={saved} onClose={close} />}
    </div>
  );
}
