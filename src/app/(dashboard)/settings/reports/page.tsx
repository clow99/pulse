'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Alert, Badge, Button, Card, Input, Title } from '@velocityuikit/velocityui';
import { PageTransition } from '@/components/motion';
import type { SessionUser, SiteWithStats } from '@/types';
import { DEFAULT_SHARED_REPORTS, PRODUCT_REPORTS, REPORT_LABELS } from '@/lib/report-catalog';
import type { ReportKind } from '@/lib/reports';
import { presetDateRange, reportDateRange, validDateRange } from '@/lib/report-date-range';
import { SharedReports } from '@/components/shared/SharedReports';

interface ShareLinkItem {
  id: string;
  name: string;
  token: string;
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
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const orgId = user?.activeOrgId ?? '';

  const [sites, setSites] = useState<SiteWithStats[]>([]);
  const [shareLinks, setShareLinks] = useState<ShareLinkItem[]>([]);
  const [scheduledReports, setScheduledReports] = useState<ScheduledReportItem[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [shareName, setShareName] = useState('Client dashboard');
  const [scheduleName, setScheduleName] = useState('Weekly Pulse summary');
  const [scheduleTarget, setScheduleTarget] = useState('');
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

  const selectedSite = useMemo(
    () => sites.find((site) => site.id === selectedSiteId) ?? sites[0],
    [selectedSiteId, sites]
  );

  const loadData = useCallback(async () => {
    if (!orgId) return;
    const [sitesRes, linksRes, scheduledRes] = await Promise.all([
      fetch(`/api/sites?orgId=${encodeURIComponent(orgId)}`),
      fetch(`/api/share-links?orgId=${orgId}`),
      fetch(`/api/scheduled-reports?orgId=${orgId}`),
    ]);
    if (sitesRes.ok) {
      const data = await sitesRes.json();
      if (Array.isArray(data)) {
        setSites(data);
        setSelectedSiteId((current) => current || data[0]?.id || '');
      }
    }
    if (linksRes.ok) setShareLinks(await linksRes.json());
    if (scheduledRes.ok) setScheduledReports(await scheduledRes.json());
  }, [orgId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
    if (!ready || !selectedSite) return;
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
      await loadData();
    } catch {
      setError('Unable to save this report. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function createScheduledReport() {
    if (!ready || !selectedSite) return;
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
      await loadData();
    } catch {
      setError('Unable to save this report. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function revokeShareLink(id: string) {
    await fetch(`/api/share-links/${id}`, { method: 'DELETE' });
    await loadData();
  }

  async function toggleScheduledReport(report: ScheduledReportItem) {
    await fetch(`/api/scheduled-reports/${report.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !report.enabled }),
    });
    await loadData();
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
              Create read-only dashboard links, JSON/CSV exports, and scheduled report definitions.
            </p>
          </div>
        </div>

        {error && <Alert variant="danger" style={{ marginBottom: '1rem' }}>{error}</Alert>}

        <div className="pulse-settings-grid">
          <Card variant="shadow">
            <Card.Header><Title level="h3" size="sm">Report Bundle</Title></Card.Header>
            <Card.Body>
              <div className="pulse-form-stack">
                <label className="pulse-label">
                  Site
                  <select className="pulse-select" value={selectedSite?.id || ''} onChange={(e) => { setPreview(undefined); setSelectedSiteId(e.target.value); }}>
                    {sites.map((site) => <option key={site.id} value={site.id}>{site.name || site.domain}</option>)}
                  </select>
                </label>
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

          <Card variant="shadow">
            <Card.Header><Title level="h3" size="sm">Create Share Link</Title></Card.Header>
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
                <Button variant="primary" disabled={!ready || saving} onClick={createShareLink} loading={saving}>Create Share Link</Button>
              </div>
            </Card.Body>
          </Card>

          <Card variant="shadow">
            <Card.Header><Title level="h3" size="sm">Schedule Summary</Title></Card.Header>
            <Card.Body>
              <div className="pulse-form-stack">
                <Input label="Name" value={scheduleName} onChange={(event) => setScheduleName(event.target.value)} fullWidth />
                <select aria-label="Delivery frequency" className="pulse-select" value={frequency} onChange={(event) => setFrequency(event.target.value as 'daily' | 'weekly' | 'monthly')}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
                <select aria-label="Delivery channel" className="pulse-select" value={scheduleChannelType} onChange={(event) => setScheduleChannelType(event.target.value as 'email' | 'webhook')}>
                  <option value="email">Email</option>
                  <option value="webhook">Webhook</option>
                </select>
                <Input
                  label={scheduleChannelType === 'email' ? 'Email address' : 'Webhook URL'}
                  value={scheduleTarget}
                  onChange={(event) => setScheduleTarget(event.target.value)}
                  fullWidth
                />
                <Button variant="primary" disabled={!ready || saving || !scheduleTarget.trim()} onClick={createScheduledReport} loading={saving}>Schedule Report</Button>
              </div>
            </Card.Body>
          </Card>
        </div>

        {previewing && (
          <section ref={previewPanel} tabIndex={-1} aria-label="Shared report preview" className="pulse-share-preview">
            <h2>{shareName}</h2>
            <p className="pulse-page-subtitle">{selectedSite?.name || selectedSite?.domain} · Last 30 days · Preview only</p>
            <SharedReports reports={selectedReports} data={preview.data} />
          </section>
        )}

        <div className="pulse-section">
          <Title level="h3" size="sm">Share Links</Title>
          <div className="pulse-card-list" style={{ marginTop: '1rem' }}>
            {shareLinks.length === 0 ? <div className="pulse-empty-state">No share links yet.</div> : shareLinks.map((link) => {
              const expired = !!link.expiresAt && new Date(link.expiresAt) <= new Date();
              const unavailable = link.revokedAt || expired || !link.reports.length;
              return (
                <div key={link.id} className="pulse-list-row">
                  <span className="pulse-list-row-main">
                    <span className="pulse-list-row-title">{link.name}</span>
                    <Badge size="sm" variant={unavailable ? 'default' : 'success'}>{link.revokedAt ? 'Revoked' : expired ? 'Expired' : !link.reports.length ? 'Empty' : 'Active'}</Badge>
                  </span>
                  <span className="pulse-list-row-meta">{link.site.name || link.site.domain} · {link.reports.join(', ')}{link.expiresAt && ` · Expires ${new Date(link.expiresAt).toLocaleDateString()}`}</span>
                  <div className="pulse-table-actions">
                    <Button variant="secondary" size="sm" disabled={!!unavailable} onClick={() => copyUrl(link.url)}>{copied === link.url ? 'Copied' : 'Copy URL'}</Button>
                    {!link.revokedAt && <Button variant="danger" size="sm" onClick={() => revokeShareLink(link.id)}>Revoke</Button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pulse-section">
          <Title level="h3" size="sm">Scheduled Reports</Title>
          <div className="pulse-card-list" style={{ marginTop: '1rem' }}>
            {scheduledReports.length === 0 ? <div className="pulse-empty-state">No scheduled reports yet.</div> : scheduledReports.map((report) => (
              <div key={report.id} className="pulse-list-row">
                <span className="pulse-list-row-main">
                  <span className="pulse-list-row-title">{report.name}</span>
                  <Badge size="sm" variant={report.enabled ? 'success' : 'default'}>{report.enabled ? 'Enabled' : 'Paused'}</Badge>
                </span>
                <span className="pulse-list-row-meta">
                  {report.frequency} {report.channelType} to {report.target} · next {report.nextRunAt ? new Date(report.nextRunAt).toLocaleDateString() : 'not scheduled'}
                </span>
                <Button variant="secondary" size="sm" onClick={() => toggleScheduledReport(report)}>
                  {report.enabled ? 'Pause' : 'Enable'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
