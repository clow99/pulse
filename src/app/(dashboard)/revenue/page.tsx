'use client';

import { useSiteReport } from '@/components/dashboard/useSiteReport';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { useState } from 'react';
import { formatAmount, type CurrencyTotal } from '@/lib/revenue';
import { Card, Title } from '@velocityuikit/velocityui';
import { PageTransition } from '@/components/motion';
import { DateRangePicker } from '@/components/dashboard/DateRangePicker';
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
  landingPages: 'Landing Pages',
  devices: 'Devices',
  countries: 'Countries',
};

export default function RevenuePage() {
  const report = useSiteReport<RevenueData>('revenue');
  const { from, to, setRange, data } = report;
  const [activeBreakdown, setActiveBreakdown] = useState('sources');

  return (
    <PageTransition>
      <div className="pulse-page">
        <div className="pulse-page-header">
          <Title level="h1" size="lg">Revenue</Title>
          <DateRangePicker from={from} to={to} onChange={setRange} />
        </div>
        <ReportContent report={report}>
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
              columns={[
                { key: 'name', header: breakdownLabels[activeBreakdown] || 'Name' },
                { key: 'revenue', header: 'Revenue', render: (value, row) => formatAmount(String(row.currency), Number(value)) },
                { key: 'orders', header: 'Orders' },
                { key: 'averageOrderValue', header: 'AOV', render: (value, row) => formatAmount(String(row.currency), Number(value)) },
              ]}
              data={data?.breakdowns[activeBreakdown] ?? []}
            />
          </div>
        </ReportContent>
      </div>
    </PageTransition>
  );
}
