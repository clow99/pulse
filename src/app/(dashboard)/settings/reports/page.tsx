'use client';

import { useEffect, useRef, useState } from 'react';
import { useDashboardResource } from '@/components/dashboard/useSiteReport';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { SettingsSitePicker, useSettingsSite } from '../SettingsSitePicker';
import { Alert, Badge, Button, Card, Input, Title } from '@velocityuikit/velocityui';
import { PageTransition } from '@/components/motion';
import type { SiteWithStats } from '@/types';
import { DEFAULT_SHARED_REPORTS, PRODUCT_REPORTS, REPORT_LABELS } from '@/lib/report-catalog';
import type { ReportKind } from '@/lib/reports';
import { presetDateRange, reportDateRange, validDateRange } from '@/lib/report-date-range';
import { SharedReports } from '@/components/shared/SharedReports';

interface ShareLinkItem {
  id: string;
  name: string;
  url: string;
  reports: string[];
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  site: { id: string; name: string; domain: string };
}

interface ScheduledReportItem {
  id: string;
  name: string;
  reports: string[];
  frequency: string;
  channelType: string;
  target: string;
  enabled: boolean;
  nextRunAt: string | null;
  site: { id: string; name: string; domain: string };
}

export default function ReportSettingsPage() {
  const { orgId, canManage } = useDashboard();

  const query = `?orgId=${encodeURIComponent(orgId)}`;
  const siteList = useDashboardResource<SiteWithStats[]>(`/api/sites${query}`);
  const links = useDashboardResource<ShareLinkItem[]>(`/api/share-links${query}`);
  const schedules = useDashboardResource<ScheduledReportItem[]>(`/api/scheduled-reports${query}`);
  const sites = [...(siteList.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const selectedSite = useSettingsSite(sites);
  const shareLinks = links.data?.filter((link) => !selectedSite || link.site.id === selectedSite.id);
  const scheduledReports = schedules.data?.filter((item) => !selectedSite || item.site.id === selectedSite.id);
  const [revoking, setRevoking] = useState<ShareLinkItem>();
  const [shareName, setShareName] = useState('Client dashboard');
  const [scheduleName, setScheduleName] = useState('Weekly Pulse summary');
  const [recipient, setRecipient] = useState<{ siteId?: string; value: string }>();
  const scheduleTarget = recipient && recipient.siteId === selectedSite?.id ? recipient.value : '';
  const setScheduleTarget = (value: string) => setRecipient({ siteId: selectedSite?.id, value });
  const [scheduleChannelType, setScheduleChannelType] = useState<'email' | 'webhook'>('email');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedReports, setSelectedReports] = useState<ReportKind[]>([...DEFAULT_SHARED_REPORTS]);
  const [range, setRange] = useState(() => presetDateRange());
  const [expiryDays, setExpiryDays] = useState(0);
  const [preview, setPreview] = useState<{ key: string; data: Record<string, unknown> }>();
  const [downloading, setDownloading] = useState<'csv' | 'json' | 'preview'>();
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const bundleKey = JSON.stringify([selectedSite?.id, selectedReports]);
  const ready = Boolean(orgId && selectedSite && selectedReports.length);
  const validDates = validDateRange(range.from, range.to);
  const previewing = preview?.key === bundleKey;
  const previewPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (previewing) previewPanel.current?.focus();
  }, [previewing]);

  async function readBundle(action: 'csv' | 'json' | 'preview') {
    if (!ready || !selectedSite || downloading) return;
    if (action === 'preview' && previewing) {
      setPreview(undefined);
      return;
    }
    if (action !== 'preview' && !validDates) return;
    setError(null);
    setDownloading(action);
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 30);
    const dates = action === 'preview'
      ? { from: start.toISOString(), to: now.toISOString() }
      : reportDateRange(range.from, range.to);
    const params = new URLSearchParams({
      siteId: selectedSite.id, ...dates, reports: selectedReports.join(','), format: action === 'csv' ? 'csv' : 'json',
    });
    if (action === 'preview') params.set('preview', 'true');
    try {
      const res = await fetch(`/api/reports/export?${params}`);
      if (!res.ok) throw new Error();
      if (action === 'preview') {
        setPreview({ key: bundleKey, data: (await res.json()).data });
      } else {
        const url = URL.createObjectURL(await res.blob());
        const link = document.createElement('a');
        link.download = `pulse-${selectedSite.domain}-${range.from}-${range.to}.${action}`;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError('Unable to load the selected reports. Please try again.');
    } finally {
      setDownloading(undefined);
    }
  }

  function toggleReport(report: ReportKind) {
    setPreview(undefined);
    setSelectedReports((current) =>
      current.includes(report)
        ? current.filter((item) => item !== report)
        : [...current, report]
    );
  }

  async function createShareLink() {
    if (!canManage || saving || !ready || !selectedSite || !shareName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/share-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId, siteId: selectedSite.id, name: shareName, reports: selectedReports,
          expiresAt: expiryDays ? new Date(Date.now() + expiryDays * 86400000).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create share link');
        return;
      }
      links.retry();
    } catch {
      setError('Unable to save this report. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function createScheduledReport() {
    if (!canManage || saving || !ready || !selectedSite || !scheduleName.trim() || !scheduleTarget.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/scheduled-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId,
          siteId: selectedSite.id,
          name: scheduleName,
          reports: selectedReports,
          frequency,
          channelType: scheduleChannelType,
          target: scheduleTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create scheduled report');
        return;
      }
      setScheduleTarget('');
      schedules.retry();
    } catch {
      setError('Unable to save this report. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function updateReport(url: string, options: RequestInit, reload: () => void) {
    if (saving || !canManage) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(url, options);
      if (!res.ok) throw new Error();
      reload();
      setRevoking(undefined);
    } catch {
      setError('Could not update the report. Refresh the list and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${url}`);
      setCopied(url);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError('Unable to copy the link. Check clipboard access and try again.');
    }
  }

  return (
    <PageTransition>
      <div className="pulse-page">
        <div className="pulse-page-header">
          <div>
            <Title level="h1" size="lg">Report Sharing</Title>
            <p className="pulse-page-subtitle">
              {canManage ? 'Choose a site to export reports, share read-only links or schedule delivery.' : 'Choose a site to download a CSV or JSON report.'}
            </p>
          </div>
        </div>

        {siteList.error && <LoadError section="sites" retry={siteList.retry} />}
        {error && !revoking && <Alert variant="danger" style={{ marginBottom: '1rem' }}>{error}</Alert>}

        <div className="pulse-settings-grid">
          <Card variant="shadow">
            <Card.Header><Title level="h2" size="sm">Report Bundle</Title></Card.Header>
            <Card.Body>
              <div className="pulse-form-stack">
                {siteList.loading ? <p role="status">Loading sites…</p> : <SettingsSitePicker sites={sites} allowAll onChange={() => {
                  setPreview(undefined);
                  setError(null);
                  setScheduleTarget('');
                }} />}
                <div className="pulse-report-toggle-grid">
                  {PRODUCT_REPORTS.map((report) => (
                    <button
                      key={report}
                      type="button"
                      className={`pulse-report-toggle${selectedReports.includes(report) ? ' active' : ''}`}
                      aria-pressed={selectedReports.includes(report)}
                      onClick={() => toggleReport(report)}
                    >
                      {REPORT_LABELS[report]}
                    </button>
                  ))}
                </div>
                {!selectedReports.length && <p role="status">Choose at least one report.</p>}
                <div className="pulse-bundle-actions">
                  <label>Export from<input type="date" className="pulse-select" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} /></label>
                  <label>Export to<input type="date" className="pulse-select" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} /></label>
                </div>
                {!validDates && <p role="alert">Choose a valid export period.</p>}
                <div className="pulse-bundle-actions">
                  {(['csv', 'json'] as const).map((format) => (
                    <Button key={format} variant="secondary" disabled={!ready || !validDates || !!downloading}
                      onClick={() => readBundle(format)} loading={downloading === format}>
                      Download {format.toUpperCase()}
                    </Button>
                  ))}
                </div>
                <p className="pulse-page-subtitle">Dates apply to downloads. Shared links and scheduled reports cover the last 30 days. Insights show current items.</p>
              </div>
            </Card.Body>
          </Card>

          {canManage && <Card variant="shadow">
            <Card.Header><Title level="h2" size="sm">Create Share Link</Title></Card.Header>
            <Card.Body>
              <div className="pulse-form-stack">
                <Input label="Name" value={shareName} onChange={(event) => setShareName(event.target.value)} fullWidth />
                <label className="pulse-label">Link expiry
                  <select className="pulse-select" value={expiryDays} onChange={(event) => setExpiryDays(Number(event.target.value))}>
                    <option value={0}>Until revoked</option>
                    {[1, 7, 30, 90].map((days) => <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'}</option>)}
                  </select>
                </label>
                <p className="pulse-page-subtitle">Anyone with the link can view the selected sections.</p>
                <Button variant="secondary" disabled={!ready || !!downloading} loading={downloading === 'preview'}
                  onClick={() => readBundle('preview')}>{previewing ? 'Hide preview' : 'Preview shared report'}</Button>
                <Button variant="primary" disabled={!ready || saving || !shareName.trim()} onClick={createShareLink} loading={saving}>Create Share Link</Button>
              </div>
            </Card.Body>
          </Card>}

          {canManage && <Card variant="shadow">
            <Card.Header><Title level="h2" size="sm">Schedule Summary</Title></Card.Header>
            <Card.Body>
              <div className="pulse-form-stack">
                <Input label="Name" value={scheduleName} onChange={(event) => setScheduleName(event.target.value)} fullWidth />
                <select aria-label="Delivery frequency" className="pulse-select" value={frequency} onChange={(event) => setFrequency(event.target.value as 'daily' | 'weekly' | 'monthly')}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <select aria-label="Delivery channel" className="pulse-select" value={scheduleChannelType} onChange={(event) => { setScheduleChannelType(event.target.value as 'email' | 'webhook'); setScheduleTarget(''); }}>
                  <option value="email">Email</option>
                  <option value="webhook">Webhook</option>
                </select>
                <Input
                  label={scheduleChannelType === 'email' ? 'Email address' : 'Webhook URL'}
                  disabled={!selectedSite}
                  value={scheduleTarget}
                  onChange={(event) => setScheduleTarget(event.target.value)}
                  fullWidth
                />
                <Button variant="primary" disabled={!ready || saving || !scheduleName.trim() || !scheduleTarget.trim()} onClick={createScheduledReport} loading={saving}>Schedule Report</Button>
              </div>
            </Card.Body>
          </Card>}
        </div>

        {previewing && (
          <section ref={previewPanel} tabIndex={-1} aria-label="Shared report preview" className="pulse-share-preview">
            <h2>{shareName}</h2>
            <p className="pulse-page-subtitle">{selectedSite?.name || selectedSite?.domain} · Last 30 days · Preview only</p>
            <SharedReports reports={selectedReports} data={preview.data} />
          </section>
        )}

        <div className="pulse-section">
          <Title level="h2" size="sm">Share Links</Title>
          <div className="pulse-card-list" style={{ marginTop: '1rem' }}>
            {links.error ? <LoadError section="share links" retry={links.retry} />
              : !shareLinks ? <p role="status">Loading links…</p> : shareLinks.length === 0 ? <div className="pulse-empty-state">No share links yet.</div> : shareLinks.map((link) => {
              const expired = !!link.expiresAt && new Date(link.expiresAt) <= new Date();
              const unavailable = link.revokedAt || expired || !link.reports.length;
              return (
                <div key={link.id} className="pulse-list-row">
                  <span className="pulse-list-row-main">
                    <span className="pulse-list-row-title">{link.name}</span>
                    <Badge size="sm" variant={unavailable ? 'default' : 'success'}>{link.revokedAt ? 'Revoked' : expired ? 'Expired' : !link.reports.length ? 'Empty' : 'Active'}</Badge>
                  </span>
                  <span className="pulse-list-row-meta">{link.site.domain} · {link.reports.join(', ')}{link.expiresAt && ` · Expires ${new Date(link.expiresAt).toLocaleDateString()}`}</span>
                  <div className="pulse-table-actions">
                    <Button variant="secondary" size="sm" disabled={!!unavailable} onClick={() => copyUrl(link.url)}>{copied === link.url ? 'Copied' : 'Copy URL'}</Button>
                    {canManage && !link.revokedAt && <Button variant="danger" size="sm" disabled={saving} onClick={() => { setError(null); setRevoking(link); }}>Revoke</Button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pulse-section">
          <Title level="h2" size="sm">Scheduled Reports</Title>
          <div className="pulse-card-list" style={{ marginTop: '1rem' }}>
            {schedules.error ? <LoadError section="scheduled reports" retry={schedules.retry} />
              : !scheduledReports ? <p role="status">Loading schedules…</p> : scheduledReports.length === 0 ? <div className="pulse-empty-state">No scheduled reports yet.</div> : scheduledReports.map((report) => (
              <div key={report.id} className="pulse-list-row">
                <span className="pulse-list-row-main">
                  <span className="pulse-list-row-title">{report.name}</span>
                  <Badge size="sm" variant={report.enabled ? 'success' : 'default'}>{report.enabled ? 'Enabled' : 'Paused'}</Badge>
                </span>
                <span className="pulse-list-row-meta">
                  {report.site.domain} · {report.frequency} {report.channelType}
                  {canManage && report.channelType === 'email' && ` to ${report.target}`}
                  {report.enabled && report.nextRunAt && ` · Next ${new Date(report.nextRunAt).toLocaleDateString()}`}
                </span>
                {canManage && <Button variant="secondary" size="sm" disabled={saving} onClick={() => updateReport(
                  `/api/scheduled-reports/${report.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled: !report.enabled }),
                  }, schedules.retry)}>
                  {report.enabled ? 'Pause' : 'Enable'}
                </Button>}
              </div>
            ))}
          </div>
        </div>
        {revoking && (
          <WorkspaceDialog title="Revoke this link?" busy={saving} onClose={() => { setRevoking(undefined); setError(null); }}>
            <div className="pulse-form-stack">
              <p>Anyone using “{revoking.name}” to view reports for <strong>{revoking.site.domain}</strong> will lose access.</p>
              {error && <p role="alert">{error}</p>}
              <div className="pulse-table-actions">
                <Button variant="secondary" disabled={saving} onClick={() => { setRevoking(undefined); setError(null); }}>Cancel</Button>
                <Button variant="danger" disabled={saving} onClick={() => updateReport(
                  `/api/share-links/${revoking.id}`, { method: 'DELETE' }, links.retry,
                )}>Revoke link</Button>
              </div>
            </div>
          </WorkspaceDialog>
        )}
      </div>
    </PageTransition>
  );
}

function LoadError({ section, retry }: { section: string; retry: () => void }) {
  return (
    <div className="pulse-report-notice" role="alert">
      Couldn’t load {section}.
      <button type="button" onClick={retry}>Try again</button>
    </div>
  );
}
