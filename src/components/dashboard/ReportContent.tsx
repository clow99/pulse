import type { ReactNode } from 'react';

interface ReportStatus {
  siteId: string;
  error?: string;
  loading: boolean;
  retry: () => void;
}

export function ReportContent({ report, children }: { report: ReportStatus; children: ReactNode }) {
  if (!report.siteId) return <p className="pulse-empty-state">Select a website to view this report.</p>;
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
