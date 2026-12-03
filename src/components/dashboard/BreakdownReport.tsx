'use client';

import { useState } from 'react';
import { Tabs } from '@velocityuikit/velocityui';
import { DateRangePicker } from './DateRangePicker';
import { ReportTable } from './ReportTable';
import { BarChart } from './BarChart';
import { useSiteReport } from './useSiteReport';

interface ReportTab { key: string; label: string; dimension: string }
type Breakdown = { count: number; percentage: number } & Record<string, unknown>;

export function BreakdownReport({ title, report, description, tabs }: {
  title: string;
  report: string;
  description: string;
  tabs: ReportTab[];
}) {
  const [active, setActive] = useState(tabs[0].key);
  const { from, to, setRange, siteId, loading, data, error, retry } = useSiteReport<Record<string, Breakdown[]>>(report);
  const items = tabs.map(({ key, label, dimension }) => {
    const rows = (data?.[key] ?? []).map((item) => ({
      name: String(item[dimension] || 'Unknown'),
      value: item.count,
      percentage: item.percentage,
    })).sort((first, second) => second.value - first.value);
    return {
      value: key,
      label,
      children: (
        <div className="pulse-breakdown-layout">
          {rows.length > 0 && (
            <section className="pulse-ranking" aria-label={`Leading ${label.toLowerCase()}`}>
              <h2>Top {label.toLowerCase()}</h2>
              <BarChart data={rows.slice(0, 6)} />
            </section>
          )}
          <ReportTable
            label={`${label} by pageviews`}
            columns={[
              { key: 'name', header: label },
              { key: 'value', header: 'Pageviews' },
              { key: 'percentage', header: 'Share', render: (value) => `${Number(value).toFixed(1)}%` },
            ]}
            data={rows}
            loading={loading}
            emptyTitle={siteId ? 'No results for this period' : 'No website selected'}
            emptyDescription={siteId ? 'Choose a wider reporting period to see more activity.' : 'Add a website in site settings to start collecting traffic.'}
          />
        </div>
      ),
    };
  });
  return (
    <div className="pulse-page">
      <header className="pulse-page-header">
        <div className="pulse-page-title-group"><h1>{title}</h1><p className="pulse-page-subtitle">{description}</p></div>
        <DateRangePicker from={from} to={to} onChange={setRange} />
      </header>
      {error ? (
        <div className="pulse-report-notice" role="alert">{error}<button type="button" onClick={retry}>Try again</button></div>
      ) : (
        <div className="pulse-breakdown-tabs"><Tabs value={active} onChange={setActive} items={items} /></div>
      )}
    </div>
  );
}
