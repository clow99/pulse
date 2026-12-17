'use client';

import { useDashboard } from './DashboardShell';
import { DateRangePicker } from './DateRangePicker';
import type { useReportDateRange } from './useReportDateRange';

export function SiteReportHeader({ title, description, range }: {
  title: string;
  description: string;
  range?: ReturnType<typeof useReportDateRange>;
}) {
  const { selectedSite } = useDashboard();
  return (
    <header className="pulse-page-header">
      <div className="pulse-page-title-group">
        <h1>{title}</h1>
        <p className="pulse-page-subtitle">
          {description}{selectedSite && <> for <strong>{selectedSite.domain}</strong></>}
        </p>
      </div>
      {selectedSite && range && <DateRangePicker from={range.from} to={range.to} onChange={range.setRange} />}
    </header>
  );
}
