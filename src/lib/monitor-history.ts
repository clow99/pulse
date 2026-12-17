import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export const monitorSummarySelect = {
  id: true,
  enabled: true,
  type: true,
  nextRunAt: true,
  intervalSeconds: true,
  incidents: { where: { status: 'open' }, select: { id: true } },
} satisfies Prisma.MonitorSelect;

export interface MonitorCheck {
  isUp: boolean;
  checkedAt: Date;
  responseTime: number | null;
  statusCode: number | null;
}

// Use one bounded index scan per authorized monitor. A nested relation "take"
// can fetch the entire check history into the Prisma engine before trimming it.
export async function loadMonitorHistory(ids: string[]) {
  const history = new Map<string, MonitorCheck[]>();
  if (!ids.length) return history;
  const rows = await prisma.$queryRaw<(MonitorCheck & { monitorId: string })[]>`
    SELECT recent.*
    FROM unnest(ARRAY[${Prisma.join(ids)}]::text[]) AS requested(id)
    CROSS JOIN LATERAL (
      SELECT "monitorId", "checkedAt", "isUp", "responseTime", "statusCode"
      FROM "UptimeCheck"
      WHERE "monitorId" = requested.id
      ORDER BY "checkedAt" DESC, "id" DESC LIMIT 24
    ) AS recent
    ORDER BY recent."checkedAt" DESC
  `;
  for (const { monitorId, ...check } of rows) {
    const checks = history.get(monitorId) ?? [];
    checks.push(check);
    history.set(monitorId, checks);
  }
  return history;
}

export function withHistory<T extends { id: string; nextRunAt: Date | null; intervalSeconds: number }>(
  monitor: T, history: Map<string, MonitorCheck[]>, now: Date,
) {
  return {
    ...monitor,
    checks: history.get(monitor.id) ?? [],
    // Allow for the scheduler's minute boundary and a missed run.
    overdue: !!monitor.nextRunAt && now.getTime() - monitor.nextRunAt.getTime() > Math.max(120, monitor.intervalSeconds) * 1000,
  };
}
