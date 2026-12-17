import { expect, it, vi } from 'vitest';
import { loadMonitorHistory, withHistory } from './monitor-history';

const query = vi.hoisted(() => vi.fn());
vi.mock('./prisma', () => ({ prisma: { $queryRaw: query } }));

it('fetches checks for only the requested monitors with one bounded query', async () => {
  expect((await loadMonitorHistory([])).size).toBe(0);
  expect(query).not.toHaveBeenCalled();
  query.mockResolvedValueOnce([
    { monitorId: 'a', isUp: true }, { monitorId: 'b', isUp: false }, { monitorId: 'a', isUp: false },
  ]);
  const history = await loadMonitorHistory(['a', 'b']);
  expect(history.get('a')).toEqual([{ isUp: true }, { isUp: false }]);
  expect(history.get('b')).toEqual([{ isUp: false }]);
  expect(query.mock.calls[0][0].join('')).toContain('LIMIT 24');
  expect(query.mock.calls[0][1].values).toEqual(['a', 'b']);
});

it('allows scheduler jitter and treats a missed interval as overdue', () => {
  const monitor = { id: 'a', nextRunAt: new Date(0), intervalSeconds: 300 };
  expect(withHistory(monitor, new Map(), new Date(60_000)).overdue).toBe(false);
  expect(withHistory(monitor, new Map(), new Date(301_000)).overdue).toBe(true);
  expect(withHistory({ ...monitor, nextRunAt: null }, new Map(), new Date(301_000)).overdue).toBe(false);
});
