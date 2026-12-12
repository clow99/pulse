import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createSiteSchema } from '@/lib/validation';
import { generateSiteToken } from '@/lib/tokens';
import type { SessionUser } from '@/types';
import { defaultSiteCheck, siteMonitors, siteServiceSelect } from '@/lib/site-monitors';
import { generateSlug } from '@/lib/slugify';

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as SessionUser;
    const memberships = await prisma.orgMembership.findMany({
      where: { userId: user.id },
      select: { orgId: true },
    });

    if (memberships.length === 0) {
      return NextResponse.json([]);
    }

    const requestedOrg = new URL(request.url).searchParams.get('orgId');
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
      id: site.id, name: site.name, domain: site.domain, token: site.token,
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

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { orgId, ...siteData } = body;

    if (!orgId) {
      return NextResponse.json(
        { error: 'orgId is required' },
        { status: 400 }
      );
    }

    const parsed = createSiteSchema.safeParse(siteData);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const membership = await prisma.orgMembership.findFirst({
      where: {
        userId: session.user.id,
        orgId,
        role: { in: ['owner', 'admin'] },
      },
    });

    if (!membership) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const token = generateSiteToken();

    const site = await prisma.$transaction(async (tx) => {
      const baseSlug = generateSlug(parsed.data.name) || 'project';
      const existing = await tx.project.findUnique({ where: { orgId_slug: { orgId, slug: baseSlug } }, select: { id: true } });
      const slug = existing ? `${baseSlug}-${token.slice(-8).toLowerCase()}` : baseSlug;
      const project = await tx.project.create({ data: { orgId, name: parsed.data.name, slug, description: `Project intelligence for ${parsed.data.domain}` } });
      const environment = await tx.environment.create({ data: { projectId: project.id, name: 'Production', slug: 'production', kind: 'production' } });
      const service = await tx.service.create({ data: { environmentId: environment.id, name: 'Web', slug: 'web', kind: 'web' } });
      const createdSite = await tx.site.create({
        data: {
          name: parsed.data.name,
          domain: parsed.data.domain,
          collectWebVitals: parsed.data.collectWebVitals ?? false,
          token,
          orgId,
          serviceId: service.id,
        },
      });
      await tx.monitor.create({
        data: {
          serviceId: service.id,
          name: `${parsed.data.name} HTTP`,
          type: 'http',
          config: defaultSiteCheck(createdSite),
          nextRunAt: new Date(),
        },
      });
      return createdSite;
    });

    return NextResponse.json(site, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
