'use client';

import { useSiteReport } from '@/components/dashboard/useSiteReport';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { useState } from 'react';
import { formatAmount, type CurrencyTotal } from '@/lib/revenue';
import { Card } from '@velocityuikit/velocityui';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { PageTransition } from '@/components/motion';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { ReportTable } from '@/components/dashboard/ReportTable';

interface RevenueRow {
  name: string;
  currency: string;
  revenue: number;
  orders: number;
  averageOrderValue: number;
}

interface RevenueData {
  summary: { byCurrency: CurrencyTotal[] };
  breakdowns: Record<string, RevenueRow[]>;
}

const breakdownLabels: Record<string, string> = {
  sources: 'Sources',
  sourceGroups: 'Source groups',
  campaigns: 'Campaigns',
  referrers: 'Referrers',
  landingPages: 'Landing pages',
  devices: 'Devices',
  countries: 'Countries',
};

export default function RevenuePage() {
  const report = useSiteReport<RevenueData>('revenue');
  const { data } = report;
  const [activeBreakdown, setActiveBreakdown] = useState('sources');

  return (
    <PageTransition>
      <div className="pulse-page">
        <SiteReportHeader title="Revenue" description="Orders and revenue" range={report} />
        <ReportContent report={report}>
          {!data?.summary.byCurrency.length ? (
            <section className="pulse-overview-state">
              <DashboardIcon name="revenue" width={30} height={30} />
              <h2>No revenue in this period</h2>
              <p>Try another date range or check that your purchase events include a positive value and a currency.</p>
            </section>
          ) : <>
          {data?.summary.byCurrency.map((row) => (
            <div key={row.currency} className="pulse-revenue-summary">
              {[
                ['Total revenue', formatAmount(row.currency, row.totalRevenue)],
                ['Orders', row.orders.toLocaleString()],
                ['Average order', formatAmount(row.currency, row.averageOrderValue)],
              ].map(([label, value]) => (
                <Card key={label} variant="shadow">
                  <Card.Body><span>{label}</span><strong>{value}</strong></Card.Body>
                </Card>
              ))}
            </div>
          ))}

          <div className="pulse-section">
            <div className="pulse-tasks-tabs" style={{ display: 'inline-flex', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {Object.entries(breakdownLabels).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activeBreakdown === key}
                  onClick={() => setActiveBreakdown(key)}
                  className={`pulse-tasks-tab ${activeBreakdown === key ? 'active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <ReportTable
              label={`Revenue by ${breakdownLabels[activeBreakdown].toLowerCase()}`}
              columns={[
                { key: 'name', header: breakdownLabels[activeBreakdown] || 'Name' },
                { key: 'revenue', header: 'Revenue', render: (value, row) => formatAmount(String(row.currency), Number(value)) },
                { key: 'orders', header: 'Orders' },
                { key: 'averageOrderValue', header: 'AOV', render: (value, row) => formatAmount(String(row.currency), Number(value)) },
              ]}
              data={data?.breakdowns[activeBreakdown] ?? []}
            />
          </div>
          </>}
        </ReportContent>
      </div>
    </PageTransition>
  );
}
