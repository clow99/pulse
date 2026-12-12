import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { parseReportList } from '@/lib/report-catalog';
import { exportPageBatches, getReportData, parseDateRange, type ReportKind } from '@/lib/reports';
import { verifySiteAccess } from '@/lib/site-access';
import { z } from 'zod';

const exportQuerySchema = z.object({
  siteId: z.string().uuid(),
  from: z.string().min(1),
  to: z.string().min(1),
  reports: z.string().optional(),
  preview: z.literal('true').optional(),
  format: z.enum(['json', 'csv']).optional().default('json'),
});

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = exportQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams)
    );
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid params' }, { status: 400 });
    }

    const range = parseDateRange(parsed.data.from, parsed.data.to);
    if (!range) {
      return NextResponse.json({ error: 'Invalid date range' }, { status: 400 });
    }

    const access = await verifySiteAccess(session.user.id, parsed.data.siteId);
    if (!access) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const reports = parseReportList(parsed.data.reports);
    if (!reports.length) {
      return NextResponse.json({ error: 'Choose valid reports.' }, { status: 400 });
    }
    const { siteId, format, preview } = parsed.data;
    const includePages = !preview && reports.includes('pages');
    const data = Object.fromEntries(await Promise.all(
      reports.filter((kind) => !includePages || kind !== 'pages')
        .map(async (kind) => [kind, await getReportData(kind, siteId, range)] as const)
    ));
    const meta = {
      siteId,
      range: { from: range.fromDate.toISOString(), to: range.toDate.toISOString() },
      reports,
    };
    if (format === 'json' && !includePages) return NextResponse.json({ ...meta, data });
    const batches = includePages ? exportPageBatches(siteId, range) : null;
    const parts = encodeExport(format, meta, data, batches);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        const next = await parts.next();
        if (next.done) controller.close();
        else controller.enqueue(encoder.encode(next.value));
      },
      async cancel() { await parts.return(undefined); },
    });
    return new NextResponse(stream, { headers: {
      'Content-Type': format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="pulse-export.${format}"`,
      'Cache-Control': 'private, no-store',
    } });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function csvLines(rows: string[][]) {
  return rows.map((row) => row.map(escapeCsv).join(',')).join('\n') + '\n';
}

async function* encodeExport(
  format: 'csv' | 'json',
  meta: { siteId: string; range: { from: string; to: string }; reports: ReportKind[] },
  data: Record<string, unknown>,
  pages: ReturnType<typeof exportPageBatches> | null,
) {
  if (format === 'csv') {
    const rows = [['report', 'section', 'metric', 'value']];
    for (const [report, value] of Object.entries(data)) flattenCsv(report, '', value, rows);
    yield csvLines(rows);
  } else {
    // All other reports are complete. Only the unbounded page list needs streaming.
    const fields = Object.entries(data).map(([kind, value]) => `${JSON.stringify(kind)}:${JSON.stringify(value)},`).join('');
    yield `${JSON.stringify(meta).slice(0, -1)},"data":{${fields}"pages":{"data":[`;
  }
  if (!pages) return;
  let total = 0;
  for await (const batch of pages) {
    if (format === 'csv') {
      const rows: string[][] = [];
      batch.forEach((item, i) => flattenCsv('pages', `data[${total + i}]`, item, rows));
      yield csvLines(rows);
    } else {
      yield (total ? ',' : '') + batch.map((item) => JSON.stringify(item)).join(',');
    }
    total += batch.length;
  }
  const info = { total, page: 1, limit: total };
  if (format === 'csv') {
    const rows: string[][] = [];
    flattenCsv('pages', '', info, rows);
    yield csvLines(rows);
  } else {
    yield `],${JSON.stringify(info).slice(1)}}}`;
  }
}

function flattenCsv(report: string, path: string, value: unknown, rows: string[][]) {
  if (value instanceof Date) value = value.toISOString();
  if (Array.isArray(value)) {
    value.forEach((item, index) => flattenCsv(report, `${path}[${index}]`, item, rows));
    return;
  }

  if (value && typeof value === 'object') {
    for (const [key, nextValue] of Object.entries(value)) {
      flattenCsv(report, path ? `${path}.${key}` : key, nextValue, rows);
    }
    return;
  }

  const parts = path.split('.');
  rows.push([report, parts.slice(0, -1).join('.') || 'root', parts[parts.length - 1] || 'value', String(value ?? '')]);
}

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}
