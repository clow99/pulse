import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getPageDetail, getPagesReport, parseDateRange } from '@/lib/reports';
import { verifySiteAccess } from '@/lib/site-access';
import { reportFiltersSchema } from '@/lib/validation';
import { z } from 'zod';

const reportQuerySchema = reportFiltersSchema
  .pick({ siteId: true, from: true, to: true, page: true, limit: true, search: true })
  .extend({
    from: z.string().min(1),
    to: z.string().min(1),
    sort: z.enum(['views', 'visitors', 'pathname']).optional(),
    direction: z.enum(['asc', 'desc']).optional(),
    pathname: z.string().max(2000).optional(),
  });

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const parsed = reportQuerySchema.safeParse(
      Object.fromEntries(url.searchParams)
    );
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid params' }, { status: 400 });
    }

    const { siteId, from, to, page, limit, search, sort, direction } = parsed.data;
    const range = parseDateRange(from, to);
    if (!range) {
      return NextResponse.json({ error: 'Invalid date range' }, { status: 400 });
    }

    const siteAccess = await verifySiteAccess(session.user.id, siteId);
    if (!siteAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (parsed.data.pathname !== undefined) {
      return NextResponse.json(await getPageDetail(siteId, range, parsed.data.pathname));
    }
    return NextResponse.json(
      await getPagesReport(siteId, range, { page, limit, search, sort, direction })
    );
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
