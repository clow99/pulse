import type { StatItem } from '@/components/dashboard/StatsCards';
import type { StatsOverview, TimeseriesPoint } from '@/types';

export function countMetrics(stats: StatsOverview, history: TimeseriesPoint[], paths: number): StatItem[] {
  const hourly = history[0]?.date.includes(':');
  const peak = history.reduce<TimeseriesPoint | undefined>((best, row) =>
    !best || row.pageviews > best.pageviews ? row : best, undefined);
  const active = history.filter(row => row.pageviews > 0).length;
  return [
    { label: 'Pageviews', value: stats.pageviews, change: stats.pageviewsChange,
      hideChange: !stats.pageviewsChange, detail: 'Document loads' },
    { label: hourly ? 'Active hours' : 'Active days', value: active, change: 0,
      hideChange: true, detail: 'With at least one view' },
    { label: hourly ? 'Peak hourly views' : 'Peak daily views', value: peak?.pageviews ?? 0,
      change: 0, hideChange: true, detail: peak ? `${peak.date} UTC` : 'No views' },
    { label: 'Covered paths', value: paths, change: 0, hideChange: true, detail: 'Public pages only' },
  ];
}
