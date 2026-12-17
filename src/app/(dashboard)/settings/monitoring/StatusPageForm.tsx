'use client';

import { useState } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import styles from './monitoring.module.css';

interface SiteChoice {
  id: string;
  name: string;
  domain: string;
  serviceId: string | null;
}

export function StatusPageForm({ sites, pending, onSave }: {
  sites: SiteChoice[];
  pending: boolean;
  onSave: (body: object, reset: () => void) => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const selected = sites.filter((site) => ids.includes(site.id));
  // A status page can contain at most one component per service.
  const services = new Set(selected.map((site) => site.serviceId).filter(Boolean));
  const matches = sites.filter((site) => `${site.name} ${site.domain}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <details className={styles.create}>
      <summary>Create a status page</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!selected.length || pending) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        onSave({
          name: String(values.get('name')).trim(), slug: values.get('slug'),
          components: selected.map(({ id, name }) => ({ siteId: id, name })),
        }, () => {
          form.reset();
          setIds([]);
          setSearch('');
        });
      }}>
        <div className={styles.pair}>
          <label>Page name
            <input className="pulse-input-native" name="name" required maxLength={100} pattern=".*\S.*" placeholder="Service status" />
          </label>
          <label>URL after /status/
            <input className="pulse-input-native" name="slug" required minLength={2} maxLength={80} pattern="[a-z0-9\-]+" title="Lowercase letters, digits and hyphens" placeholder="service-status" />
          </label>
        </div>
        <fieldset disabled={pending}>
          <legend>Sites to publish</legend>
          <input className="pulse-input-native" type="search" aria-label="Find sites to publish" placeholder="Search by site or domain"
            value={search} onChange={(event) => setSearch(event.target.value)} />
          <div className={styles.choices}>
            {matches.map((site) => {
              const checked = ids.includes(site.id);
              const conflict = !checked && !!site.serviceId && services.has(site.serviceId);
              return (
                <label key={site.id}>
                  <input type="checkbox" checked={checked} disabled={conflict} onChange={() =>
                    setIds(checked ? ids.filter((id) => id !== site.id) : [...ids, site.id])} />
                  <span>{site.name}<small>{site.domain}{conflict && ' · Service already selected'}</small></span>
                </label>
              );
            })}
            {!matches.length && <p>No matching sites.</p>}
          </div>
        </fieldset>
        <p role="status">{selected.length ? `Public sites · ${selected.map((site) => site.domain).join(', ')}` : 'Select the sites whose status anyone with the URL may see.'}</p>
        <div className={styles.inline}>
          <button type="submit" className="pulse-action-button primary" disabled={!selected.length || pending}>
            <DashboardIcon name="globe" /> Publish {selected.length || ''} {selected.length === 1 ? 'site' : 'sites'}
          </button>
          {selected.length > 0 && <button type="button" className="pulse-action-button" disabled={pending} onClick={() => setIds([])}>Clear selection</button>}
        </div>
      </form>
    </details>
  );
}
