import { describe, expect, it } from 'vitest';
import { availabilitySeries } from './availability';

const passing = {
  id: 'first', checkedAt: '2026-01-02T11:55:34Z', isUp: true,
  statusCode: 200, responseTime: 84, error: null,
};
const failed = {
  id: 'second', checkedAt: '2026-01-02T12:00:00Z', isUp: false,
  statusCode: null, responseTime: null, error: 'Timeout',
};
const bucket = { date: '2026-01-02', uptimePercentage: 50, avgResponseTime: 84 };

describe('uptime history', () => {
  it('uses chronological checks for a new site without turning timeouts into zero milliseconds', () => {
    const recent = [failed, passing];
    expect(availabilitySeries([bucket], recent)).toEqual({
      individual: true,
      points: [
        { date: '2026-01-02 11:55', uptimePercentage: 100, avgResponseTime: 84 },
        { date: '2026-01-02 12:00', uptimePercentage: 0, avgResponseTime: null },
      ],
    });
    expect(recent[0]).toBe(failed);
  });

  it('preserves the full date range once at least three buckets are available', () => {
    const points = [bucket, { ...bucket, date: '2026-01-03' }, { ...bucket, date: '2026-01-04' }];
    expect(availabilitySeries(points, [passing])).toEqual({ points, individual: false });
    expect(availabilitySeries([], [])).toEqual({ individual: false, points: [] });
  });
});
