'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { SiteMark } from '@/components/dashboard/SiteMark';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import styles from './SiteSwitcher.module.css';

type Site = { id: string; name: string; domain: string };

export function SiteSwitcher({ sites, currentSiteId, destination }: {
  sites: Site[];
  currentSiteId: string;
  destination: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = sites.find((site) => site.id === currentSiteId);
  const label = current?.name || (sites.length ? 'All sites' : 'No active sites');
  const matches = sites.filter((site) => `${site.name} ${site.domain}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

  function close() {
    setOpen(false);
    setQuery('');
  }
  function select(id: string) {
    const next = new URLSearchParams({ siteId: id });
    for (const key of ['from', 'to']) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    close();
    router.push(`${destination}?${next}`);
  }
  return (
    <>
      <button type="button" className={styles.trigger} title={current?.domain || 'Switch website'} aria-haspopup="dialog"
        aria-label={`Switch website · ${current?.domain || label}`} onClick={() => setOpen(true)}>
        <DashboardIcon name="globe" /><span>{label}</span><DashboardIcon name="chevronDown" />
      </button>
      {open && <WorkspaceDialog title="Switch website" onClose={close}>
        <input data-initial-focus type="search" aria-label="Search sites" placeholder="Search by name or domain"
          value={query} onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || matches.length !== 1 || event.nativeEvent.isComposing) return;
            // Closing the native dialog restores focus to the trigger. Do not
            // let the same Enter key activate it again in Chromium.
            event.preventDefault();
            select(matches[0].id);
          }} />
        <ul className={styles.results} aria-label="Active sites">
          {matches.map((site) => <li key={site.id}>
            <button type="button" onClick={() => select(site.id)} aria-current={site.id === currentSiteId || undefined}>
              <SiteMark name={site.name} domain={site.domain} />
              <span><strong>{site.name}</strong><small>{site.domain}</small></span>
              {site.id === currentSiteId && <DashboardIcon name="check" />}
            </button>
          </li>)}
          {!matches.length && <li role="status">{sites.length ? 'No matching sites.' : 'There are no active sites in this workspace.'}</li>}
        </ul>
        <div className={styles.footer}>
          <span>{matches.length} of {sites.length} active sites</span>
          <Link onClick={close} href="/settings/sites">Manage sites <DashboardIcon name="arrow" /></Link>
        </div>
      </WorkspaceDialog>}
    </>
  );
}
