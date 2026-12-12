import { expect, it, vi } from 'vitest';
import { recordHeartbeat } from './monitoring';

const fixture = vi.hoisted(() => {
  const checks: Record<string, unknown>[] = [];
  let incident: Record<string, unknown> | null = null;
  const notify = vi.fn();
  const db = {
    async $transaction<T>(run: (tx: unknown) => Promise<T>) { return run(this); },
    monitor: {
      findUnique: async () => ({
        id: 'heartbeat', type: 'heartbeat', name: 'Imports', enabled: true, intervalSeconds: 60,
        graceSeconds: 0, service: { sites: [{ id: 'site', name: 'Example', domain: 'example.invalid' }] },
      }),
      update: vi.fn(),
    },
    alertRule: {
      findMany: async () => [
        { id: 'first', notificationChannelId: 'a', notificationChannel: { id: 'a' }, consecutiveFailures: 2, recoveryChecks: 1 },
        { id: 'second', notificationChannelId: 'b', notificationChannel: { id: 'b' }, consecutiveFailures: 4, recoveryChecks: 3 },
      ],
    },
    uptimeCheck: {
      findMany: async () => checks.slice(0, 9),
      create: async ({ data }: { data: Record<string, unknown> }) => { checks.unshift(data); return data; },
    },
    incident: {
      findFirst: async () => incident,
      create: vi.fn(async ({ data }) => (incident = { ...data, id: 'incident' })),
      update: vi.fn(async ({ data }) => {
        const result = { ...incident, ...data };
        incident = result.status === 'resolved' ? null : result;
        return result;
      }),
    },
  };
  return { db, notify };
});
vi.mock('./prisma', () => ({ prisma: fixture.db }));
vi.mock('./notifications', () => ({ sendNotification: fixture.notify }));

it('keeps one monitor incident while each channel opens and recovers on its own streak', async () => {
  for (const code of '-----+++') await recordHeartbeat('synthetic', code === '-');
  expect(fixture.db.incident.create).toHaveBeenCalledOnce();
  expect(fixture.notify.mock.calls.map(([channel, message]) => [channel.id, message.event])).toEqual([
    ['a', 'incident.opened'], ['b', 'incident.opened'], ['a', 'incident.resolved'], ['b', 'incident.resolved'],
  ]);
  expect(await fixture.db.incident.findFirst()).toBeNull();
});
