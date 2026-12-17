'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { useDashboardResource } from '@/components/dashboard/useSiteReport';
import type { InsightSummary } from '@/types';
import styles from './insights.module.css';

function Insight({ insight, onUpdate }: { insight: InsightSummary; onUpdate: () => void }) {
  const { canManage } = useDashboard();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function update(action: 'complete' | 'snooze' | 'dismiss') {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/insights/${insight.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error();
      onUpdate();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={styles.insight}>
      <header>
        <span className={`pulse-insight-severity ${insight.severity}`}>{insight.severity}</span>
        <time dateTime={insight.createdAt}>{new Date(insight.createdAt).toLocaleString()}</time>
      </header>
      <h2>{insight.title}</h2>
      <p>{insight.body}</p>
      {insight.impact && <p><strong>Impact</strong> {insight.impact}</p>}
      {insight.recommendation && <p><strong>Next step</strong> {insight.recommendation}</p>}
      {Object.keys(insight.evidence || {}).length > 0 && (
        <details className="pulse-evidence-panel">
          <summary>Evidence</summary>
          <pre>{JSON.stringify(insight.evidence, null, 2)}</pre>
        </details>
      )}
      {canManage && (
        <footer>
          <button className="pulse-action-button primary" disabled={busy} onClick={() => update('complete')}><DashboardIcon name="check" />Done</button>
          <button className="pulse-action-button" disabled={busy} onClick={() => update('snooze')}>Snooze for 7 days</button>
          <button className="pulse-action-button" disabled={busy} onClick={() => update('dismiss')}>Dismiss</button>
          {failed && <p role="alert">Couldn’t save the change. Please try again.</p>}
        </footer>
      )}
    </article>
  );
}

export default function InsightsPage() {
  const siteId = useDashboard().selectedSite?.id ?? '';
  const report = useDashboardResource<InsightSummary[]>(siteId ? `/api/insights?siteId=${siteId}` : '');
  return (
    <div className="pulse-page">
      <SiteReportHeader title="Insights" description="Recommendations" />
      <ReportContent report={{ siteId, ...report }}>
        {report.data?.length ? report.data.map((item) => (
          <Insight key={item.id} insight={item} onUpdate={report.retry} />
        )) : (
          <section className="pulse-overview-state">
            <DashboardIcon name="insights" width={30} height={30} />
            <h2>No active recommendations</h2>
            <p>Pulse looks for changes in traffic, conversions, uptime and performance. New recommendations will appear here.</p>
            <Link className="pulse-action-button" href={`/overview?siteId=${siteId}`}>View overview <DashboardIcon name="arrow" /></Link>
          </section>
        )}
      </ReportContent>
    </div>
  );
}
