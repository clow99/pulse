import Link from 'next/link';
import type { ReactNode } from 'react';
import { DashboardIcon } from './DashboardIcon';

interface ReportStatus {
  siteId: string;
  error?: string;
  loading: boolean;
  retry: () => void;
}

export function ReportContent({ report, children }: { report: ReportStatus; children: ReactNode }) {
  if (!report.siteId) return (
    <section className="pulse-overview-state">
      <DashboardIcon name="globe" width={30} height={30} />
      <h2>No active sites</h2>
      <p>A workspace admin can add a site or resume tracking on a paused site.</p>
      <Link className="pulse-action-button" href="/settings/sites">View sites <DashboardIcon name="arrow" /></Link>
    </section>
  );
  if (report.loading) return <p className="pulse-empty-state" role="status">Loading report…</p>;
  if (report.error) {
    return (
      <div className="pulse-report-notice" role="alert">
        {report.error}
        <button type="button" onClick={report.retry}>Try again</button>
      </div>
    );
  }
  return children;
}
