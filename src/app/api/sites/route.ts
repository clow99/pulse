import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { importLimit, planSites, siteInput } from '@/lib/site-import';
import { generateSiteToken } from '@/lib/tokens';
import type { SessionUser } from '@/types';
import { defaultSiteCheck, siteMonitors, siteServiceSelect } from '@/lib/site-monitors';
import { generateSlug } from '@/lib/slugify';
import { pageCountPaths } from '@/lib/page-counts';

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as SessionUser;
    const memberships = await prisma.orgMembership.findMany({
      where: { userId: user.id },
      select: { orgId: true, role: true },
    });

    if (memberships.length === 0) {
      return NextResponse.json([]);
    }

    const requestedOrg = new URL(request.url).searchParams.get('orgId');
    const managed = new Set(memberships.filter((m) => m.role === 'owner' || m.role === 'admin').map((m) => m.orgId));
    const orgIds = memberships.map((m) => m.orgId).filter((id) => !requestedOrg || id === requestedOrg);
    const sites = await prisma.site.findMany({
      where: { orgId: { in: orgIds } },
      include: { service: { select: siteServiceSelect } },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const counts = await prisma.pageview.groupBy({
      by: ['siteId'],
      where: { siteId: { in: sites.map((site) => site.id) }, timestamp: { gte: thirtyDaysAgo, lte: now } },
      _count: { id: true },
    });
    const totals = new Map(counts.map((row) => [row.siteId, row._count.id]));
    const sitesWithStats = sites.map((site) => ({
      id: site.id, name: site.name, domain: site.domain,
      token: managed.has(site.orgId) && !pageCountPaths(site.orgId, site.domain) ? site.token : undefined,
      countedPaths: pageCountPaths(site.orgId, site.domain)?.length,
      active: site.active, collectWebVitals: site.collectWebVitals, monitors: siteMonitors(site),
      createdAt: site.createdAt.toISOString(), pageviewCount: totals.get(site.id) ?? 0,
    }));

    return NextResponse.json(sitesWithStats);
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

const singleRequest = z.object({ orgId: z.string().min(1) }).extend(siteInput.shape);
const bulkRequest = z.object({ orgId: z.string().min(1), sites: z.array(siteInput).min(1).max(importLimit) });

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const parsed = (body?.sites !== undefined ? bulkRequest : singleRequest).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid site' }, { status: 400 });
    }
    const input = parsed.data;
    const { orgId } = input;
    const membership = await prisma.orgMembership.findFirst({
      where: { userId: session.user.id, orgId, role: { in: ['owner', 'admin'] } },
      select: { id: true },
    });
    if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const result = await prisma.$transaction(async (tx) => {
      // Serialize concurrent imports in this workspace, including single-site requests.
      await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${orgId} FOR UPDATE`;
      const existing = await tx.site.findMany({ where: { orgId }, select: { domain: true } });
      const { additions, skipped } = planSites('sites' in input ? input.sites : [input], existing);
      const created = [];
      for (const site of additions) {
        const base = generateSlug(site.name) || 'project';
        const conflict = await tx.project.findUnique({ where: { orgId_slug: { orgId, slug: base } }, select: { id: true } });
        const project = await tx.project.create({
          data: {
            orgId, name: site.name, slug: conflict ? `${base}-${randomUUID().slice(0, 8)}` : base,
            description: `Project intelligence for ${site.domain}`,
          },
        });
        const environment = await tx.environment.create({ data: { projectId: project.id, name: 'Production', slug: 'production', kind: 'production' } });
        const service = await tx.service.create({ data: { environmentId: environment.id, name: 'Web', slug: 'web', kind: 'web' } });
        const record = await tx.site.create({
          data: {
            name: site.name, domain: site.domain, collectWebVitals: site.collectWebVitals ?? false,
            token: generateSiteToken(), orgId, serviceId: service.id,
          },
        });
        await tx.monitor.create({
          data: {
            serviceId: service.id, name: `${site.name} HTTP`, type: 'http',
            config: defaultSiteCheck(record), nextRunAt: new Date(),
          },
        });
        created.push(record);
      }
      return { created, skipped };
    }, { timeout: 15_000 });

    if ('sites' in input) {
      const created = result.created.map(({ id, name, domain }) => ({ id, name, domain }));
      return NextResponse.json({ created, skipped: result.skipped }, { status: created.length ? 201 : 200 });
    }
    if (!result.created.length) return NextResponse.json({ error: 'This domain is already in your workspace.' }, { status: 409 });
    return NextResponse.json(result.created[0], { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not add sites. Refresh your site list and try again.' }, { status: 500 });
  }
}
