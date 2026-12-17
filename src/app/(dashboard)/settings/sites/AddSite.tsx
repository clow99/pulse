'use client';

import { useState, type FormEvent } from 'react';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import { importLimit, parseSiteLines, planSites, siteInput } from '@/lib/site-import';
import type { DirectorySite } from './SiteDirectory';
import styles from './sites.module.css';

export function AddSite({ orgId, sites, onClose, onSaved }: {
  orgId: string;
  sites: DirectorySite[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [multiple, setMultiple] = useState(false);
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lines = parseSiteLines(text);
  const { additions, skipped } = planSites(lines.entries, sites);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const single = siteInput.safeParse({ name, domain });
    if (!multiple) {
      if (!single.success) return setError(single.error.issues[0].message);
      if (planSites([single.data], sites).skipped.length) return setError('That domain is already in this workspace.');
    } else if (lines.error || !additions.length) {
      return setError(lines.error || 'Enter at least one new domain.');
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/sites', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(multiple ? { orgId, sites: lines.entries } : { orgId, ...single.data }),
      });
      const result = await res.json();
      if (!res.ok) return setError(result.error || 'Could not add sites.');
      if (!multiple) return onSaved(`${result.name} added. The first uptime check is scheduled.`);
      const count = result.created.length;
      const duplicates = result.skipped.length;
      onSaved(`Added ${count} ${count === 1 ? 'site' : 'sites'}.${duplicates ? ` Skipped ${duplicates} ${duplicates === 1 ? 'duplicate' : 'duplicates'}.` : ''}`);
    } catch {
      setError('Could not confirm the change. Refresh your site list before trying again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceDialog title={multiple ? 'Add sites' : 'Add site'} onClose={onClose} busy={busy}>
      <form className={styles.form} onSubmit={submit}>
        <div className={styles.tabs} role="group" aria-label="Entry mode">
          {['One site', 'Multiple sites'].map((label, index) =>
            <button key={label} type="button" disabled={busy} aria-pressed={multiple === Boolean(index)}
              onClick={() => { setMultiple(Boolean(index)); setError(''); }}>{label}</button>)}
        </div>
        <p>Each new site gets a production project and a five-minute HTTPS check. Add the tracker separately to measure visits.</p>
        {multiple ? <>
          <label>One domain per line, with an optional name after a comma
            <textarea value={text} rows={6} placeholder={'example.com, Example\nstore.example.com, Store'}
              onChange={(event) => { setText(event.target.value); setError(''); }} disabled={busy} />
          </label>
          {lines.error ? <p role="alert">{lines.error}</p> : <div aria-live="polite" className={styles.preview}>
            {!lines.entries.length ? `Up to ${importLimit} sites per import` : <>
              <strong>{additions.length} new · {skipped.length} {skipped.length === 1 ? 'duplicate' : 'duplicates'}</strong>
              {additions.map((site) => <span key={site.domain}>{site.domain} · {site.name}</span>)}
              {skipped.length > 0 && <small>Skipping {skipped.join(', ')}</small>}
            </>}
          </div>}
        </> : <>
          <label>Site name<input data-initial-focus value={name} required maxLength={100} disabled={busy}
            placeholder="Example" onChange={(event) => { setName(event.target.value); setError(''); }} /></label>
          <label>Domain<input value={domain} required disabled={busy} spellCheck={false} autoCapitalize="none"
            placeholder="example.com" onChange={(event) => { setDomain(event.target.value); setError(''); }} /></label>
        </>}
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" className="pulse-action-button" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="pulse-action-button primary" type="submit" disabled={busy || (multiple && !additions.length)}>
            {busy ? 'Adding…' : multiple ? `Add ${additions.length} ${additions.length === 1 ? 'site' : 'sites'}` : 'Add site'}
          </button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
