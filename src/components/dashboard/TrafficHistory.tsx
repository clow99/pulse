'use client';

import { useState } from 'react';
import type { TimeseriesPoint } from '@/types';
import { AreaChart } from './AreaChart';

export function TrafficHistory({ data }: { data: TimeseriesPoint[] }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [hidden, setHidden] = useState<'pageviews' | 'visitors' | null>(null);
  if (!data.length) return <h2 id="traffic-title" className="pulse-empty-state">No traffic history for this period</h2>;
  const hourly = data[0].date.includes(':');

  return (
    <>
      <div className="pulse-panel-heading pulse-traffic-heading">
        <h2 id="traffic-title">
          Traffic <span>{hourly ? 'Hourly' : 'Daily'} · UTC</span>
        </h2>
        {view === 'chart' && (
          <div className="pulse-chart-legend" role="group" aria-label="Visible series">
            {(['pageviews', 'visitors'] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={hidden !== key}
                onClick={() => setHidden(hidden === key ? null : key)}
                disabled={hidden !== null && hidden !== key}
              >
                <i aria-hidden="true" />
                {key === 'pageviews' ? 'Pageviews' : 'Visitors'}
              </button>
            ))}
          </div>
        )}
        <div className="pulse-view-switch" role="group" aria-label="Traffic display">
          <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>Chart</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Table</button>
        </div>
      </div>
      {view === 'chart' ? (
        <AreaChart
          data={data}
          height={200}
          hiddenSeries={hidden}
          ariaLabel={hidden === 'visitors' ? 'Pageviews over time' : hidden === 'pageviews' ? 'Visitors over time' : undefined}
          staticRender
        />
      ) : (
        <div className="pulse-history-scroll pulse-report-table" role="region" aria-label="Traffic data" tabIndex={0}>
          <table aria-label="Traffic over time">
            <thead>
              <tr><th scope="col">{hourly ? 'Hour' : 'Date'} (UTC)</th><th scope="col">Visitors</th><th scope="col">Pageviews</th></tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.date}>
                  <td>{point.date}</td>
                  <td>{point.visitors.toLocaleString()}</td>
                  <td>{point.pageviews.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
