'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { SettingsSitePicker, useSettingsSite } from '../SettingsSitePicker';
import { StatusPageForm } from './StatusPageForm';
import styles from './monitoring.module.css';

interface Channel {
  id: string;
  type: 'email' | 'webhook';
  name: string;
  target?: string;
  enabled: boolean;
}

interface Site {
  id: string;
  name: string;
  domain: string;
  active: boolean;
  serviceId: string | null;
  alertRules: {
    id: string;
    notificationChannelId: string;
    consecutiveFailures: number;
    recoveryChecks: number;
    enabled: boolean;
  }[];
}

interface StatusPage {
  id: string;
  slug: string;
  name: string;
  enabled: boolean;
  _count: { components: number };
}

interface NotificationStatus {
  emailConfigured: boolean;
  missingEmailEnv: string[];
  smtpAuthConfigured: boolean;
  uptimeCheckSecretConfigured: boolean;
  insightsCronSecretConfigured: boolean;
  scheduledReportSecretConfigured: boolean;
}

async function post(path: string, body?: object) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new Error(failure?.error || 'The request failed. Try again.');
  }
}

function Readiness() {
  const [status, setStatus] = useState<NotificationStatus | null>();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/notifications/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((value) => { if (!controller.signal.aborted) setStatus(value); })
      .catch(() => { if (!controller.signal.aborted) setStatus(null); });
    return () => controller.abort();
  }, []);
  const checks = [
    ['Uptime checks', status?.uptimeCheckSecretConfigured],
    ['Insight generation', status?.insightsCronSecretConfigured],
    ['Scheduled reports', status?.scheduledReportSecretConfigured],
    ['Email transport', status?.emailConfigured],
    ['SMTP authentication', status?.smtpAuthConfigured],
  ] as const;
  return (
    <>
      {status && !status.emailConfigured && <p className={styles.warning}>Email delivery needs {status.missingEmailEnv.join(' and ')}. Webhooks can still be configured.</p>}
      <details className={styles.readiness}>
        <summary>Delivery and scheduling</summary>
        {status ? <>
          <p>Configuration for scheduled jobs and email delivery. Check the uptime report for actual results.</p>
          <ul className={styles.list}>
            {checks.map(([name, ready]) => <li key={name}>
              <span>{name}</span><span data-ready={ready}>{ready ? 'Configured' : 'Not set'}</span>
            </li>)}
          </ul>
        </> : <p>{status === undefined ? 'Checking configuration…' : 'Configuration unavailable. Refresh to retry.'}</p>}
      </details>
    </>
  );
}

function TestChannel({ channel }: { channel: Channel }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState('');
  return (
    <div className={styles.inline}>
      <span role="status">{status}</span>
      <button type="button" className="pulse-action-button" disabled={pending || !channel.enabled}
        aria-label={`Send test to ${channel.name}`} onClick={() => start(async () => {
          setStatus('');
          try {
            await post(`/api/notification-channels/${channel.id}/test`);
            setStatus('Test sent');
          } catch {
            setStatus('Test failed. Check delivery settings.');
          }
        })}>
        {pending ? 'Sending…' : 'Send test'}
      </button>
    </div>
  );
}

export function MonitoringSettings({ sites, channels, pages }: { sites: Site[]; channels: Channel[]; pages: StatusPage[] }) {
  const { orgId, canManage } = useDashboard();
  const selected = useSettingsSite(sites);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [type, setType] = useState<'email' | 'webhook'>('email');
  const [notice, setNotice] = useState<{ section: string; message: string; failed: boolean }>();
  const active = channels.filter((channel) => channel.enabled);

  function save(section: string, body: object, message: string, reset?: () => void) {
    if (!canManage || pending) return;
    setNotice(undefined);
    start(async () => {
      try {
        await post(`/api/${section}`, body);
        reset?.();
        setNotice({ section, message, failed: false });
        router.refresh();
      } catch (error) {
        setNotice({ section, message: error instanceof Error ? error.message : 'The request failed. Try again.', failed: true });
      }
    });
  }
  const feedback = (section: string) => notice?.section === section && (
    <p role={notice.failed ? 'alert' : 'status'} data-ready={!notice.failed}>{notice.message}</p>
  );

  return (
    <div className={`pulse-page ${styles.page}`}>
      <header className="pulse-page-header">
        <div className="pulse-page-title-group">
          <h1>Monitoring</h1>
          <p className="pulse-page-subtitle">Choose who gets alerts and which sites appear on a public status page.</p>
        </div>
        <Link href={selected?.active ? `/uptime?siteId=${selected.id}` : '/portfolio'} className="pulse-action-button">
          <DashboardIcon name="uptime" />{selected?.active ? 'View uptime' : 'View portfolio'}
        </Link>
      </header>
      <div className={styles.grid}>
        <section className={styles.panel} id="alert-rules">
          <h2><DashboardIcon name="events" />Uptime alerts</h2>
          <SettingsSitePicker sites={sites} onChange={() => setNotice(undefined)} />
          {selected && (selected.alertRules.length > 0 ? (
            <ul className={styles.list}>
              {selected.alertRules.map((rule) => (
                <li key={rule.id}>
                  <span>
                    <strong>{channels.find((channel) => channel.id === rule.notificationChannelId)?.name}</strong>
                    <small>{rule.consecutiveFailures} to alert · {rule.recoveryChecks} to recover</small>
                  </span>
                  <span data-ready={rule.enabled}>{rule.enabled ? 'Enabled' : 'Disabled'}</span>
                </li>
              ))}
            </ul>
          ) : <p>No alert rules for {selected.domain}.</p>)}
          {canManage && !active.length && <p>Add a notification channel to create an alert rule.</p>}
          {canManage && selected && active.length > 0 && (
            <form key={selected.id} onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              save('alert-rules', {
                siteId: selected.id, notificationChannelId: values.get('channel'),
                consecutiveFailures: Number(values.get('failures')), recoveryChecks: Number(values.get('recoveries')),
              }, `Alert rule added for ${selected.domain}.`);
            }}>
              <label>Send alerts to
                <select className="pulse-select" name="channel" required>
                  {active.map((channel) => <option key={channel.id} value={channel.id}>{channel.name} · {channel.type}</option>)}
                </select>
              </label>
              <div className={styles.pair}>
                <label>Failures to alert<input className="pulse-input-native" type="number" name="failures" required min="1" max="10" defaultValue="2" /></label>
                <label>Successes to recover<input className="pulse-input-native" type="number" name="recoveries" required min="1" max="10" defaultValue="1" /></label>
              </div>
              <button className="pulse-action-button primary" disabled={pending}>Add alert rule</button>
            </form>
          )}
          {feedback('alert-rules')}
        </section>

        <section className={styles.panel}>
          <h2><DashboardIcon name="settings" />Notification channels</h2>
          {channels.length ? <ul className={styles.list}>
            {channels.map((channel) => (
              <li key={channel.id}>
                <span>
                  <strong>{channel.name}</strong>
                  <small>{channel.type === 'email' ? channel.target || 'Email' : 'Webhook'}{!channel.enabled && ' · Disabled'}</small>
                </span>
                {canManage && <TestChannel channel={channel} />}
              </li>
            ))}
          </ul> : <p>No channels yet.</p>}
          {canManage && <>
            <form onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const values = new FormData(form);
              save('notification-channels', {
                orgId, type, name: String(values.get('name')).trim(), target: String(values.get('target')).trim(),
              }, 'Channel added.', () => form.reset());
            }}>
              <div className={styles.pair}>
                <label>Delivery method
                  <select className="pulse-select" value={type} onChange={(event) => setType(event.target.value === 'email' ? 'email' : 'webhook')}>
                    <option value="email">Email</option><option value="webhook">Webhook</option>
                  </select>
                </label>
                <label>Channel name<input required name="name" maxLength={100} className="pulse-input-native" placeholder="Operations" /></label>
              </div>
              <label>{type === 'email' ? 'Email address' : 'Webhook URL'}
                <input key={type} required name="target" maxLength={500} className="pulse-input-native"
                  type={type === 'email' ? 'email' : 'url'} placeholder={type === 'email' ? 'alerts@example.com' : 'https://example.com/alerts'} />
              </label>
              <button className="pulse-action-button" disabled={pending}><DashboardIcon name="plus" />Add channel</button>
            </form>
            {feedback('notification-channels')}
            <Readiness />
          </>}
        </section>

        <section className={styles.panel}>
          <h2><DashboardIcon name="globe" />Public status pages</h2>
          {pages.length ? <ul className={styles.list}>
            {pages.map((page) => (
              <li key={page.id}>
                <span><strong>{page.name}</strong><small>{page._count.components} {page._count.components === 1 ? 'component' : 'components'}</small></span>
                {page.enabled ? <a href={`/status/${page.slug}`} target="_blank" rel="noopener noreferrer">
                  /status/{page.slug} <DashboardIcon name="arrowUpRight" />
                </a> : <span>Disabled</span>}
              </li>
            ))}
          </ul> : <p>No public status pages yet.</p>}
          {canManage && sites.length > 0 && <StatusPageForm sites={sites} pending={pending}
            onSave={(body, reset) => save('status-pages', { orgId, ...body }, 'Status page published.', reset)} />}
          {feedback('status-pages')}
        </section>
      </div>
    </div>
  );
}
