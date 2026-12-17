import type { UptimeCheckResult, UptimeTimeseriesPoint } from '@/types';

export function availabilitySeries(timeseries: UptimeTimeseriesPoint[], recentChecks: UptimeCheckResult[]) {
  // A newly linked site may have just one measured day. Use actual checks
  // until there are enough hourly or daily buckets to compare.
  const individual = timeseries.length < 3 && recentChecks.length > 0;
  const points = individual ? [...recentChecks].reverse().map((check) => ({
    date: check.checkedAt.slice(0, 16).replace('T', ' '),
    uptimePercentage: check.isUp ? 100 : 0,
    avgResponseTime: check.responseTime,
  })) : timeseries;
  return { points, individual };
}
