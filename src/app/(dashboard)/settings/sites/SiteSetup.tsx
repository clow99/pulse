'use client';

import { useEffect, useState } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import type { DirectorySite } from './SiteDirectory';
import styles from './sites.module.css';

interface SetupCheck {
  snippet: string | null;
  paths?: string[];
  hasData: boolean;
  recentData: boolean;
  domainMatch: boolean | null;
  tokenStatus: string;
  lastSeen: { at: string; hostname: string; pathname: string } | null;
  troubleshooting: string[];
}

export function SiteSetup({ site, onClose }: { site: DirectorySite; onClose: () => void }) {
  const [setup, setSetup] = useState<SetupCheck>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(`/api/sites/${site.id}/setup-check`, { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setSetup(data);
      } catch {
        if (!controller.signal.aborted) setError('Could not check the tracker. Try again.');
      }
    }
    void load();
    return () => controller.abort();
  }, [site.id, revision]);

  function refresh() {
    setError('');
    setCopied(false);
    setSetup(undefined);
    setRevision((n) => n + 1);
  }
  async function copy() {
    if (!setup?.snippet) return;
    try {
      await navigator.clipboard.writeText(setup.snippet);
      setError('');
      setCopied(true);
    } catch {
      setError('Could not copy automatically. Select the snippet below and copy it manually.');
    }
  }
  async function rotate() {
    if (rotating) return;
    setRotating(true);
    setNotice('');
    setSetup(undefined);
    setError('');
    try {
      const response = await fetch(`/api/sites/${site.id}/regenerate-token`, { method: 'POST' });
      if (!response.ok) throw new Error();
      setNotice('Token replaced. Install the new snippet on your site.');
      refresh();
    } catch {
      setError('Could not confirm token replacement. Recheck the current snippet before trying again.');
    } finally {
      setConfirming(false);
      setRotating(false);
    }
  }
  const checks = setup ? [
    { label: 'Analytics enabled', ok: setup.tokenStatus === 'active' },
    { label: site.countedPaths ? 'Page counts received' : 'Tracking data received', ok: setup.hasData },
    { label: 'Data in the last 24 hours', ok: setup.recentData },
    { label: setup.domainMatch === null ? 'Waiting for a hostname' : 'Hostname matches', ok: setup.domainMatch },
  ] : [];

  return (
    <WorkspaceDialog title={confirming ? 'Replace tracking token?' : site.countedPaths ? `Page counts · ${site.name}` : `Set up ${site.name}`} busy={rotating} onClose={onClose}>
      <div className={styles.form}>
        {confirming ? <>
          <p>The current tracker on <strong>{site.domain}</strong> will stop working immediately. Install the new snippet to resume collection.</p>
          <div className={styles.actions}>
            <button type="button" className="pulse-action-button" disabled={rotating} onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className={styles.danger} disabled={rotating} onClick={rotate}>Replace token</button>
          </div>
        </> : <>
          {site.countedPaths ? <p><strong>{site.domain}</strong> counts public page loads on the server. Pulse receives the site, path and minute. It uses no browser script, cookies or visitor identifiers.</p>
            : <p>Place this script in the head of <strong>{site.domain}</strong> on the pages you want to measure.</p>}
          {notice && <p role="status">{notice}</p>}
          {error && <p role="alert">{error}</p>}
          {setup ? <>
            {setup.paths ? <details className={styles.tips}>
              <summary>{setup.paths.length} public {setup.paths.length === 1 ? 'path' : 'paths'} covered</summary>
              <ul>{setup.paths.map(path => <li key={path}><code>{path}</code></li>)}</ul>
            </details> : <div className={styles.snippet}>
              <div>
                <strong>Tracker snippet</strong>
                <button className="pulse-action-button" onClick={copy} type="button"><DashboardIcon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy'}</button>
              </div>
              <code>{setup.snippet}</code>
            </div>}
            <ul className={styles.checklist}>
              {checks.map((check) => <li key={check.label} data-ok={check.ok ?? 'unknown'}>
                <DashboardIcon name={check.ok ? 'check' : check.ok === null ? 'clock' : 'close'} />
                <span>{check.label}</span>
                <small>{check.ok === null ? 'Pending' : check.ok ? 'Yes' : 'No'}</small>
              </li>)}
            </ul>
            {setup.lastSeen && <p>Last seen {new Date(setup.lastSeen.at).toLocaleString()} · {setup.lastSeen.hostname}{setup.lastSeen.pathname}</p>}
            <details className={styles.tips}>
              <summary>Troubleshooting</summary>
              <ul>{setup.troubleshooting.map((item) => <li key={item}>{item}</li>)}</ul>
            </details>
          </> : !error && <p role="status">Checking tracker…</p>}
          <div className={styles.actions}>
            {setup?.snippet && <button type="button" className={styles.remove} onClick={() => setConfirming(true)}>Replace token</button>}
            <button type="button" className="pulse-action-button" disabled={!setup && !error} onClick={refresh}><DashboardIcon name="refresh" />Recheck</button>
            <button type="button" className="pulse-action-button primary" onClick={onClose}>Done</button>
          </div>
        </>}
      </div>
    </WorkspaceDialog>
  );
}
