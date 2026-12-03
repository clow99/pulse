'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import styles from './ProjectMonitorManager.module.css';

interface ServiceOption { id: string; name: string; environment: string }
type MonitorType = 'http' | 'heartbeat' | 'ssl_expiry' | 'domain_expiry';
type Feedback = { kind: 'error' | 'success'; message: string; heartbeatUrl?: string };

export function ProjectMonitorManager({ services }: { services: ServiceOption[] }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [name, setName] = useState('');
  const [type, setType] = useState<MonitorType>('http');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function createMonitor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !serviceId || !name.trim()) return;

    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/services/${serviceId}/monitors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceId, name: name.trim(), type, ...(type === 'heartbeat' ? {} : { url }) }),
      });
      const body = await response.json();
      if (!response.ok) {
        setFeedback({ kind: 'error', message: body.error || 'Could not create this monitor. Check the fields and try again.' });
        return;
      }
      setFeedback({
        kind: 'success',
        message: `Created ${name.trim()}.`,
        heartbeatUrl: body.heartbeatSecret
          ? `${window.location.origin}/api/heartbeats/${body.heartbeatSecret}`
          : undefined,
      });
      setName('');
      setUrl('');
      router.refresh();
    } catch {
      setFeedback({ kind: 'error', message: 'Could not confirm creation. Refresh the project to check before trying again.' });
    } finally {
      setBusy(false);
    }
  }

  if (!services.length) return null;

  return (
    <form onSubmit={createMonitor} className={styles.form} aria-labelledby="add-monitor-heading">
      <h2 id="add-monitor-heading">Add monitor</h2>
      <fieldset className={styles.fields} disabled={busy}>
        <legend>Monitor configuration</legend>
        <label>
          Service
          <select value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
            {services.map((service) => <option key={service.id} value={service.id}>{service.environment} / {service.name}</option>)}
          </select>
        </label>
        <label>
          Monitor type
          <select value={type} onChange={(event) => setType(event.target.value as MonitorType)}>
            <option value="http">HTTP</option>
            <option value="heartbeat">Heartbeat</option>
            <option value="ssl_expiry">SSL expiry</option>
            <option value="domain_expiry">Domain expiry</option>
          </select>
        </label>
        <label>
          Monitor name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} pattern={'.*\\S.*'} required />
        </label>
        {type !== 'heartbeat' && <label>
          Target URL
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com" type="url" required />
        </label>}
      </fieldset>
      <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create monitor'}</button>
      {feedback && <div className={styles.feedback} data-kind={feedback.kind} role={feedback.kind === 'error' ? 'alert' : 'status'}>
        {feedback.message}
        {feedback.heartbeatUrl && <p>Save this heartbeat URL now. <code>{feedback.heartbeatUrl}</code></p>}
      </div>}
    </form>
  );
}
