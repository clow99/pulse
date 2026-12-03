'use client';

import { useState } from 'react';
import type { TimeseriesPoint } from '@/types';
import { AreaChart } from './AreaChart';

export function TrafficHistory({ data }: { data: TimeseriesPoint[] }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const hourly = data[0].date.includes(':');

  return (
    <>
      <div className="pulse-panel-heading pulse-traffic-heading">
        <div>
          <h2 id="traffic-title">Traffic over time</h2>
          <p>{hourly ? 'Hourly' : 'Daily'} totals · UTC</p>
        </div>
        <div className="pulse-view-switch" role="group" aria-label="Traffic display">
          <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>Chart</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>Table</button>
        </div>
      </div>
      {view === 'chart' ? (
        <>
          <div className="pulse-chart-legend">
            <span><i />Visitors</span>
            <span><i />Pageviews</span>
          </div>
          <AreaChart data={data} height={236} staticRender />
        </>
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
