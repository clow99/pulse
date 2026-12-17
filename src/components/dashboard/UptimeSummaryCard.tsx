'use client';

import Link from 'next/link';
import { DashboardIcon } from './DashboardIcon';
import type { UptimeSummary } from '@/types';

interface UptimeSummaryCardProps {
  data: UptimeSummary | null;
  href: string;
}

const STATUS_CONFIG = {
  up: { color: 'var(--pulse-success)', label: 'Last check passed' },
  down: { color: 'var(--pulse-danger)', label: 'Last check failed' },
  unknown: { color: 'var(--pulse-text-secondary)', label: 'No data' },
} as const;

function formatTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function UptimeSummaryCard({ data, href }: UptimeSummaryCardProps) {
  const status = STATUS_CONFIG[data?.totalChecks ? data.currentStatus : 'unknown'];

  return (
    <Link className="pulse-uptime-summary-card" href={href}>
      <span className="pulse-uptime-summary-status" style={{ color: status.color }}>
        {data ? status.label : 'Unavailable'}
      </span>
      {data?.totalChecks ? (
        <>
          <span><strong>{data.uptimePercentage.toFixed(2)}%</strong> uptime</span>
          <span className="pulse-uptime-meter" aria-hidden="true">
            <span style={{ width: `${data.uptimePercentage}%` }} />
          </span>
          {data.avgResponseTime != null && <span>{data.avgResponseTime} ms avg. response</span>}
          <span>{data.totalChecks.toLocaleString()} {data.totalChecks === 1 ? 'check' : 'checks'}</span>
          {data.lastCheck && <time dateTime={data.lastCheck.checkedAt} title={data.lastCheck.checkedAt}>{formatTimeAgo(data.lastCheck.checkedAt)}</time>}
        </>
      ) : (
        <span>View uptime monitoring</span>
      )}
      <DashboardIcon name="arrow" />
    </Link>
  );
}
