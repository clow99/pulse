import { createHash, randomBytes } from 'crypto';
import tls from 'tls';
import { isIP } from 'net';
import { nextAlertState } from './uptime-alerts';
import type { Monitor, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { assertSafeHttpUrl, resolveSafeHttpUrl, safeFetch } from './safe-fetch';
import { sendNotification, type NotificationPayload } from './notifications';

export interface MonitorConfig {
  url?: string;
  method?: 'GET' | 'HEAD';
  expectedStatusMin?: number;
  expectedStatusMax?: number;
  bodyContains?: string | null;
  warningDays?: number;
}

interface MonitorResult {
  isUp: boolean;
  statusCode: number | null;
  responseTime: number | null;
  error: string | null;
  metadata: Prisma.InputJsonObject;
}

const HEARTBEAT_PREFIX = 'pulse_hb_';

export function createHeartbeatSecret() {
  const secret = `${HEARTBEAT_PREFIX}${randomBytes(32).toString('base64url')}`;
  return {
    secret,
    hash: createHash('sha256').update(secret).digest('hex'),
    prefix: secret.slice(0, 18),
  };
}

export function hashHeartbeatSecret(secret: string) {
  return createHash('sha256').update(secret).digest('hex');
}

function monitorConfig(monitor: Pick<Monitor, 'config'>): MonitorConfig {
  return (monitor.config ?? {}) as MonitorConfig;
}

async function runHttpMonitor(monitor: Monitor): Promise<MonitorResult> {
  const config = monitorConfig(monitor);
  if (!config.url) throw new Error('HTTP monitor URL is missing');
  const started = Date.now();
  const method = config.bodyContains ? 'GET' : (config.method ?? 'HEAD');
  const response = await safeFetch(config.url, {
    method,
    signal: AbortSignal.timeout(monitor.timeoutMs),
    headers: { 'User-Agent': 'Pulse-Monitor/1.0' },
  });
  const responseTime = Date.now() - started;
  const min = config.expectedStatusMin ?? 200;
  const max = config.expectedStatusMax ?? 399;
  let isUp = response.status >= min && response.status <= max;
  let error = isUp ? null : `Expected HTTP ${min}-${max}, received ${response.status}`;
  if (isUp && config.bodyContains) {
    const body = (await response.text()).slice(0, 65_536);
    isUp = body.includes(config.bodyContains);
    if (!isUp) error = 'Expected response text was not found';
  }
  return {
    isUp,
    statusCode: response.status,
    responseTime,
    error,
    metadata: { type: 'http', method, url: config.url },
  };
}

async function runSslMonitor(monitor: Monitor): Promise<MonitorResult> {
  const config = monitorConfig(monitor);
  if (!config.url) throw new Error('SSL monitor URL is missing');
  const started = Date.now();
  const certificate = await new Promise<tls.PeerCertificate>((resolve, reject) => {
    let socket: tls.TLSSocket | undefined;
    let completed = false;
    const fail = (error: unknown) => {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      socket?.destroy();
      reject(error);
    };
    // Bound both DNS resolution and the TLS handshake. A late DNS result must
    // never create a connection after this check has already timed out.
    const timer = setTimeout(() => fail(new Error('TLS connection timed out')), monitor.timeoutMs);
    void resolveSafeHttpUrl(config.url!).then(({ url, addresses }) => {
      if (completed) return;
      const hostname = url.hostname.replace(/^\[|\]$/g, '');
      socket = tls.connect({
        host: addresses[0].address,
        port: Number(url.port || 443),
        servername: isIP(hostname) ? undefined : hostname,
        rejectUnauthorized: false,
      });
      socket.once('secureConnect', () => {
        if (completed) return;
        const cert = socket!.getPeerCertificate();
        completed = true;
        clearTimeout(timer);
        socket!.end();
        resolve(cert);
      });
      socket.once('error', fail);
    }).catch(fail);
  });
  const expiresAt = new Date(certificate.valid_to);
  const daysRemaining = Math.floor((expiresAt.getTime() - Date.now()) / 86_400_000);
  const warningDays = config.warningDays ?? 30;
  const isUp = Number.isFinite(daysRemaining) && daysRemaining > warningDays;
  return {
    isUp,
    statusCode: null,
    responseTime: Date.now() - started,
    error: isUp ? null : `TLS certificate expires in ${daysRemaining} day(s)`,
    metadata: { type: 'ssl_expiry', expiresAt: expiresAt.toISOString(), daysRemaining, warningDays },
  };
}

async function runDomainMonitor(monitor: Monitor): Promise<MonitorResult> {
  const config = monitorConfig(monitor);
  if (!config.url) throw new Error('Domain monitor URL is missing');
  const target = await assertSafeHttpUrl(config.url);
  const started = Date.now();
  const response = await safeFetch(`https://rdap.org/domain/${encodeURIComponent(target.hostname)}`, {
    signal: AbortSignal.timeout(monitor.timeoutMs),
    headers: { Accept: 'application/rdap+json, application/json' },
  });
  if (!response.ok) {
    return {
      isUp: true,
      statusCode: response.status,
      responseTime: Date.now() - started,
      error: null,
      metadata: { type: 'domain_expiry', status: 'unknown', reason: `RDAP HTTP ${response.status}` },
    };
  }
  const data = await response.json() as { events?: Array<{ eventAction?: string; eventDate?: string }> };
  const expiry = data.events?.find((event) => ['expiration', 'expiry'].includes(event.eventAction ?? ''))?.eventDate;
  if (!expiry) {
    return {
      isUp: true,
      statusCode: response.status,
      responseTime: Date.now() - started,
      error: null,
      metadata: { type: 'domain_expiry', status: 'unknown', reason: 'RDAP response has no expiration event' },
    };
  }
  const expiresAt = new Date(expiry);
  const daysRemaining = Math.floor((expiresAt.getTime() - Date.now()) / 86_400_000);
  const warningDays = config.warningDays ?? 30;
  const isUp = Number.isFinite(daysRemaining) && daysRemaining > warningDays;
  return {
    isUp,
    statusCode: response.status,
    responseTime: Date.now() - started,
    error: isUp ? null : `Domain registration expires in ${daysRemaining} day(s)`,
    metadata: { type: 'domain_expiry', status: isUp ? 'ok' : 'expiring', expiresAt: expiresAt.toISOString(), daysRemaining, warningDays },
  };
}

function runHeartbeatMonitor(monitor: Monitor): MonitorResult {
  const overdueAt = monitor.lastSeenAt
    ? monitor.lastSeenAt.getTime() + (monitor.intervalSeconds + monitor.graceSeconds) * 1000
    : monitor.createdAt.getTime() + (monitor.intervalSeconds + monitor.graceSeconds) * 1000;
  const isUp = Date.now() <= overdueAt;
  return {
    isUp,
    statusCode: null,
    responseTime: null,
    error: isUp ? null : 'Expected heartbeat was not received within its grace period',
    metadata: { type: 'heartbeat', lastSeenAt: monitor.lastSeenAt?.toISOString() ?? null, overdueAt: new Date(overdueAt).toISOString() },
  };
}

export async function executeMonitor(monitorId: string) {
  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
    include: {
      service: {
        include: {
          sites: { take: 1 },
          environment: { include: { project: true } },
        },
      },
    },
  });
  if (!monitor || !monitor.enabled) return null;

  let result: MonitorResult;
  try {
    if (monitor.type === 'http') result = await runHttpMonitor(monitor);
    else if (monitor.type === 'ssl_expiry') result = await runSslMonitor(monitor);
    else if (monitor.type === 'domain_expiry') result = await runDomainMonitor(monitor);
    else result = runHeartbeatMonitor(monitor);
  } catch (error) {
    result = {
      isUp: false,
      statusCode: null,
      responseTime: null,
      error: error instanceof Error ? error.message : 'Monitor check failed',
      metadata: { type: monitor.type },
    };
  }

  const check = await saveCheck(monitor, result, new Date(Date.now() + monitor.intervalSeconds * 1000));
  return { monitorId: monitor.id, ...result, checkedAt: check.checkedAt };
}

export async function recordHeartbeat(secret: string, failed = false) {
  const monitor = await prisma.monitor.findUnique({
    where: { secretHash: hashHeartbeatSecret(secret) },
    include: { service: { include: { sites: { take: 1 }, environment: { include: { project: true } } } } },
  });
  if (!monitor || monitor.type !== 'heartbeat' || !monitor.enabled) return null;
  const now = new Date();
  await saveCheck(monitor, {
    isUp: !failed, responseTime: null, statusCode: null,
    error: failed ? 'Heartbeat explicitly reported failure' : null,
    metadata: { type: 'heartbeat', reported: true },
  }, new Date(now.getTime() + (monitor.intervalSeconds + monitor.graceSeconds) * 1000), now);
  return { monitorId: monitor.id, status: failed ? 'failed' : 'ok', receivedAt: now.toISOString() };
}

export async function runDueMonitors(now = new Date()) {
  const monitors = await prisma.monitor.findMany({
    where: { enabled: true, OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }] },
    orderBy: { nextRunAt: 'asc' },
    take: 100,
  });
  const results = [];
  for (const monitor of monitors) {
    results.push(await executeMonitor(monitor.id));
  }
  return results.filter(Boolean);
}

type MonitoredService = {
  id: string;
  name: string;
  sites: NotificationPayload['site'][];
  environment: { project: { name: string } };
};

async function saveCheck(
  monitor: Monitor & { service: MonitoredService },
  result: MonitorResult,
  nextRunAt: Date,
  lastSeenAt?: Date,
) {
  const site = monitor.service.sites[0];
  const { check, incident, channels } = await prisma.$transaction(async (tx) => {
    // Updating the monitor first serializes checks for this monitor. Do all network I/O outside the lock.
    await tx.monitor.update({ where: { id: monitor.id }, data: { nextRunAt, lastSeenAt } });
    const rules = await tx.alertRule.findMany({
      where: {
        enabled: true,
        OR: [{ monitorId: monitor.id }, ...(site ? [{ siteId: site.id, monitorId: null }] : [])],
      },
      include: { notificationChannel: true },
    });
    const current = await tx.incident.findFirst({
      where: { monitorId: monitor.id, status: 'open' },
      orderBy: { startedAt: 'desc' },
    });
    const previous = await tx.uptimeCheck.findMany({
      where: { monitorId: monitor.id },
      orderBy: [{ checkedAt: 'desc' }, { id: 'desc' }],
      select: { isUp: true, metadata: true, checkedAt: true },
      take: 9, // Up to ten checks per rule, including the incoming one.
    });
    const state = nextAlertState(rules, previous, result.isUp, !!current);
    const checkedAt = new Date(Math.max(Date.now(), (previous[0]?.checkedAt.getTime() ?? 0) + 1));
    const check = await tx.uptimeCheck.create({
      data: {
        ...result, monitorId: monitor.id, siteId: site?.id ?? null, checkedAt,
        metadata: { ...result.metadata, activeAlertRules: state.active },
      },
    });
    const channels = new Map(rules
      .filter((rule) => state.changed.includes(rule.id))
      .map((rule) => [rule.notificationChannelId, rule.notificationChannel]));
    const lastNotifiedAt = channels.size ? checkedAt : undefined;
    let incident = current;
    if (!current && state.open) {
      incident = await tx.incident.create({
        data: {
          monitorId: monitor.id, siteId: check.siteId, status: 'open', startedAt: checkedAt,
          title: `${monitor.name} is failing`, description: check.error, lastNotifiedAt,
        },
      });
    } else if (current && (!state.open || lastNotifiedAt)) {
      incident = await tx.incident.update({
        where: { id: current.id },
        data: state.open ? { lastNotifiedAt } : { status: 'resolved', resolvedAt: checkedAt, lastNotifiedAt },
      });
    }
    return { check, incident, channels };
  });

  if (incident && channels.size) {
    const payload: NotificationPayload = {
      event: check.isUp ? 'incident.resolved' : 'incident.opened',
      site: site ? { id: site.id, name: site.name, domain: site.domain } : {
        id: monitor.service.id, name: monitor.service.name, domain: monitor.service.environment.project.name,
      },
      incident: {
        id: incident.id, title: check.isUp ? `${monitor.name} recovered` : incident.title,
        description: incident.description, status: check.isUp ? 'resolved' : 'open',
        startedAt: incident.startedAt.toISOString(), resolvedAt: check.isUp ? check.checkedAt.toISOString() : null,
      },
      check: { statusCode: check.statusCode, responseTime: check.responseTime, error: check.error },
    };
    await Promise.allSettled(Array.from(channels.values(), (channel) => sendNotification(channel, payload)));
  }
  return check;
}
