import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { agentSiteFilter, type AgentAuthContext } from './agent-auth';

// This scope is deliberately narrower than event/report access. Never pass on
// arbitrary paths, property values, event names, exception text or visit IDs.
const pages = [
  '/', '/projects', '/contact', '/resume', '/terms', '/privacy', '/accessibility',
  '/tools', '/convert', '/compress', '/resize', '/remove-background', '/pricing',
  '/dashboard', '/presets', '/uploads', '/uploader',
];
const actions = [
  'film_opened', 'palette_open', 'palette_select', 'navigation_contact', 'contact_email',
  'contact_copy_email', 'contact_linkedin', 'contact_github', 'upload_started',
  'job_queued', 'job_completed', 'job_cancelled', 'archive_queued', 'archive_completed',
  'result_saved', 'preset_applied',
];
const codes = [
  'script_error', 'type_error', 'range_error', 'syntax_error', 'reference_error', 'promise_rejection',
  'film_playback', 'image_upload', 'job_submit', 'job_processing', 'archive_create',
  'archive_processing', 'result_save',
];

export async function listDiagnosticSites(context: AgentAuthContext) {
  const latest = { select: { timestamp: true }, orderBy: { timestamp: 'desc' as const }, take: 1 };
  const sites = await prisma.site.findMany({
    where: agentSiteFilter(context),
    orderBy: [{ domain: 'asc' }, { id: 'asc' }],
    select: {
      id: true, domain: true, active: true, collectWebVitals: true,
      pageviews: latest, events: latest, webVitals: latest,
    },
  });
  return sites.map(({ id, domain, active, collectWebVitals, pageviews, events, webVitals }) => ({
    siteId: id, domain, active, collectWebVitals,
    lastPageviewAt: pageviews[0]?.timestamp ?? null,
    lastEventAt: events[0]?.timestamp ?? null,
    lastWebVitalAt: webVitals[0]?.timestamp ?? null,
  }));
}

type Traffic = { recent: boolean; pageviews: number; visits: number };
type Group = {
  recent: boolean; kind: 'error' | 'action'; label: string | null; page: string | null; release: string | null;
  count: number; visits: number; lastSeen: Date; p75Ms: number | null; timed: number;
};
type Vital = { recent: boolean; name: string; samples: number; p75: number; poor: number };

export async function getAppHealth(siteId: string, hours: number, now = new Date()) {
  const span = hours * 3600000;
  const start = new Date(now.getTime() - span);
  const prior = new Date(start.getTime() - span);
  // Prisma stores UTC in TIMESTAMP(3). Compare like types even when the server runs in local time.
  const utc = (date: Date) => Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
  const window = Prisma.sql`"siteId" = ${siteId} AND "timestamp" >= ${utc(prior)} AND "timestamp" < ${utc(now)}`;
  const [traffic, groups, vitals] = await Promise.all([
    prisma.$queryRaw<Traffic[]>`
      SELECT "timestamp" >= ${utc(start)} AS recent, COUNT(*)::float8 AS pageviews,
             COUNT(DISTINCT NULLIF("visitId", ''))::float8 AS visits
      FROM "Pageview" WHERE ${window} GROUP BY 1`,
    prisma.$queryRaw<Group[]>`
      WITH signals AS (
        SELECT "timestamp" >= ${utc(start)} AS recent, "timestamp", NULLIF("visitId", '') AS visit,
          CASE WHEN name = 'app_error' THEN 'error' ELSE 'action' END AS kind,
          CASE WHEN name <> 'app_error' THEN name
               WHEN properties->>'code' IN (${Prisma.join(codes)}) THEN properties->>'code' ELSE 'other' END AS label,
          CASE WHEN pathname IN (${Prisma.join(pages)}) THEN pathname
               WHEN pathname LIKE '/projects/%' THEN '/projects/:slug' ELSE 'other' END AS page,
          CASE WHEN properties->>'release' ~ '^[a-fA-F0-9]{7,12}$' THEN properties->>'release' ELSE 'unversioned' END AS release,
          CASE WHEN name = 'job_completed' AND properties->>'durationMs' ~ '^[0-9]{1,8}$'
               THEN (properties->>'durationMs')::integer END AS duration
        FROM "Event" WHERE ${window} AND properties->>'source' = 'pulse_next'
          AND name IN ('app_error', ${Prisma.join(actions)})
      ), totals AS (
        SELECT recent, kind, label, page, release, COUNT(*)::float8 AS count,
          COUNT(DISTINCT visit)::float8 AS visits, MAX("timestamp") AS "lastSeen",
          percentile_disc(0.75) WITHIN GROUP (ORDER BY duration) AS "p75Ms",
          COUNT(duration)::float8 AS timed
        FROM signals GROUP BY GROUPING SETS ((recent, kind), (recent, kind, label, page, release))
      ), ranked AS (
        SELECT *, row_number() OVER (PARTITION BY recent, kind ORDER BY label IS NULL DESC, visits DESC, count DESC, label, page, release) AS rank
        FROM totals
      )
      SELECT recent, kind, label, page, release, count, visits, "lastSeen", "p75Ms", timed
      FROM ranked WHERE rank <= 11 ORDER BY recent, kind, rank`,
    prisma.$queryRaw<Vital[]>`
      SELECT "timestamp" >= ${utc(start)} AS recent, name, COUNT(*)::float8 AS samples,
        percentile_disc(0.75) WITHIN GROUP (ORDER BY value) AS p75,
        (COUNT(*) FILTER (WHERE rating = 'poor'))::float8 AS poor
      FROM "WebVital" WHERE ${window} AND name IN ('LCP','INP','CLS','FCP','TTFB')
      GROUP BY 1, name ORDER BY name`,
  ]);

  function summarize(recent: boolean) {
    const views = traffic.find((row) => row.recent === recent);
    const summary = (kind: Group['kind']) => {
      const rows = groups.filter((row) => row.recent === recent && row.kind === kind);
      const total = rows.find((row) => row.label === null);
      return {
        count: total?.count ?? 0, visits: total?.visits ?? 0,
        top: rows.filter((row) => row.label !== null).map((row) => ({
          name: row.label, page: row.page, release: row.release, count: row.count, visits: row.visits,
          lastSeen: row.lastSeen, ...(row.timed ? { p75Ms: row.p75Ms, timed: row.timed } : {}),
        })),
      };
    };
    return {
      from: recent ? start : prior, until: recent ? now : start,
      pageviews: views?.pageviews ?? 0, visits: views?.visits ?? 0,
      errors: summary('error'), actions: summary('action'),
      vitals: vitals.filter((row) => row.recent === recent).map(({ name, p75, poor, samples }) => ({
        name, p75, unit: name === 'CLS' ? 'score' : 'ms', poor, samples,
      })),
    };
  }
  return { siteId, hours, current: summarize(true), previous: summarize(false) };
}
