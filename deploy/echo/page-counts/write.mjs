// Runs inside the existing Pulse runtime. No network listener or installation secrets.
import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';

const prisma = new PrismaClient();

async function run({ workspace, workspaceIdSha256, pages, rows }) {
  const domains = Object.keys(pages);
  if (!Array.isArray(rows) || rows.length > 500) throw new Error('Invalid batch');
  return prisma.$transaction(async tx => {
    const org = await tx.organization.findUnique({ where: { slug: workspace }, select: { id: true } });
    if (!org || createHash('sha256').update(org.id).digest('hex') !== workspaceIdSha256) {
      throw new Error('Wrong workspace');
    }
    const sites = await tx.site.findMany({
      where: { orgId: org.id, domain: { in: domains } },
      select: { id: true, active: true, domain: true },
    });
    const byHost = new Map(sites.map(s => [s.domain, s]));
    if (byHost.size !== sites.length) throw new Error('Ambiguous domain');
    const data = [];
    for (const { id, hostname, pathname, minute } of rows) {
      if (!Object.hasOwn(pages, hostname) || !pages[hostname].includes(pathname) ||
          !/^count-[0-9a-f]{64}$/.test(id) || !Number.isSafeInteger(minute)) {
        throw new Error('Invalid count');
      }
      const site = byHost.get(hostname);
      if (!site?.active) continue;
      data.push({ id, siteId: site.id, hostname, pathname, timestamp: new Date(minute * 60000) });
    }
    const { count } = data.length
      ? await tx.pageview.createMany({ data, skipDuplicates: true })
      : { count: 0 };
    return {
      matched: sites.length, active: sites.filter(s => s.active).length,
      inserted: count, duplicates: data.length - count, skipped: rows.length - data.length,
    };
  });
}

try {
  let input = '';
  for await (const part of process.stdin) input += part;
  console.log(JSON.stringify(await run(JSON.parse(input))));
} catch {
  console.error('Pulse page count import failed');
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
