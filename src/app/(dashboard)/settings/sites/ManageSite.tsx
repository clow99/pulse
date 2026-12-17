'use client';

import { useState, type FormEvent } from 'react';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import type { DirectorySite } from './SiteDirectory';
import styles from './sites.module.css';

export function ManageSite({ site, canDelete, onSaved, onClose }: {
  site: DirectorySite;
  canDelete: boolean;
  onSaved: (message: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(site.name);
  const [active, setActive] = useState(site.active);
  const [vitals, setVitals] = useState(site.collectWebVitals);
  const [deleting, setDeleting] = useState(false);
  const [pauseDefault, setPauseDefault] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const monitors = site.monitors ?? [];
  const automatic = monitors.find((monitor) => monitor.managed);
  const continuing = monitors.filter((monitor) => !pauseDefault || monitor !== automatic);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (deleting && !canDelete)) return;
    setBusy(true);
    setError('');
    const query = deleting && pauseDefault && automatic ? `?pauseMonitor=${encodeURIComponent(automatic.id)}` : '';
    try {
      const response = await fetch(`/api/sites/${site.id}${query}`, deleting ? { method: 'DELETE' } : {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), active, collectWebVitals: vitals }),
      });
      if (!response.ok) {
        setError((await response.json()).error || 'Unable to save. Try again.');
        return;
      }
      onSaved(deleting ? `${site.name} deleted.` : `${name.trim()} saved.${vitals !== site.collectWebVitals ? ' Update the tracker snippet in Setup.' : ''}`);
    } catch {
      setError('Could not confirm the change. Refresh the list before trying again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceDialog title={deleting ? 'Delete site?' : 'Manage site'} busy={busy} onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        {deleting ? <>
          <p>Deleting <strong>{site.name} ({site.domain})</strong> permanently removes its tracking history. The project remains in your portfolio.</p>
          {automatic && <label className={styles.toggle}>
            <input type="checkbox" disabled={busy} checked={pauseDefault} onChange={(event) => setPauseDefault(event.target.checked)} />
            Also pause the automatic monitor “{automatic.name}”
          </label>}
          {continuing.length > 0 && <p role="status">These monitors will keep running in the project — {continuing.map((monitor) => monitor.name).join(', ')}.</p>}
        </> : <>
          <p>{site.domain} · Added {new Date(site.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' })}</p>
          <label>Site name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} data-initial-focus disabled={busy} /></label>
          <label className={styles.toggle}>
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} disabled={busy} />
            <span>Accept analytics<small>Pausing hides this site from reports. Monitors keep running.</small></span>
          </label>
          {site.countedPaths ? <p>Pulse counts requests for {site.countedPaths} public {site.countedPaths === 1 ? 'path' : 'paths'}. Pausing stops imports. The server keeps writing anonymous counts until its logging rule is removed.</p> : <label className={styles.toggle}>
            <input type="checkbox" checked={vitals} onChange={(event) => setVitals(event.target.checked)} disabled={busy} />
            <span>Collect Web Vitals<small>After changing this setting, update the tracker snippet on your site.</small></span>
          </label>}
        </>}
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          {canDelete && !deleting && <button type="button" disabled={busy} className={styles.remove} onClick={() => { setDeleting(true); setError(''); }}>Delete site</button>}
          <button type="button" className="pulse-action-button" disabled={busy}
            onClick={() => {
              if (deleting) {
                setDeleting(false);
                setPauseDefault(false);
                setError('');
              } else onClose();
            }}>Cancel</button>
          <button type="submit" disabled={busy || (!deleting && !name.trim())} className={deleting ? styles.danger : 'pulse-action-button primary'}>
            {deleting ? 'Delete permanently' : 'Save changes'}
          </button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
