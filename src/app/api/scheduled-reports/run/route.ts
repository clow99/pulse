import nodemailer from 'nodemailer';
import { NextResponse } from 'next/server';
import type { ScheduledReport } from '@prisma/client';
import { defaultDateRange } from '@/lib/reports';
import { getReportBundle } from '@/lib/report-bundle';
import { countReportBundle, pageCountPaths } from '@/lib/page-counts';
import { reportSelection } from '@/lib/report-catalog';
import { prisma } from '@/lib/prisma';
import { safeFetch } from '@/lib/safe-fetch';

function verifySecret(request: Request) {
  const secret = process.env.SCHEDULED_REPORT_SECRET || process.env.INSIGHTS_CRON_SECRET;
  if (!secret) return false;
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return token === secret;
}

export async function POST(request: Request) {
  try {
    if (!verifySecret(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const due = await prisma.scheduledReport.findMany({
      where: {
        enabled: true,
        OR: [{ nextRunAt: null }, { nextRunAt: { lte: new Date() } }],
      },
      include: { site: { select: { name: true, domain: true } } },
      take: 25,
      orderBy: { nextRunAt: 'asc' },
    });

    const results = [];
    for (const report of due) {
      try {
        // Claim this occurrence before delivery. A crash after a send must not replay it.
        const claim = await prisma.scheduledReport.updateMany({
          where: { id: report.id, enabled: true, nextRunAt: report.nextRunAt, updatedAt: report.updatedAt },
          data: { nextRunAt: nextRunDate(report.frequency) },
        });
        if (!claim.count) {
          results.push({ id: report.id, status: 'skipped' });
          continue;
        }
        const payload = await buildScheduledPayload(report);
        await deliverScheduledReport(report, payload);
        await prisma.scheduledReport.update({
          where: { id: report.id },
          data: { lastSentAt: new Date() },
        });
        results.push({ id: report.id, status: 'sent' });
      } catch (error) {
        results.push({
          id: report.id,
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return NextResponse.json({ evaluated: due.length, results });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function buildScheduledPayload(report: ScheduledReport & { site: { name: string; domain: string } }) {
  const range = defaultDateRange();
  const reports = reportSelection.parse(report.reports);
  const bundle = await getReportBundle(reports, report.siteId, range);
  const data = pageCountPaths(report.orgId, report.site.domain) ? countReportBundle(bundle) : bundle;
  return {
    name: report.name,
    site: { name: report.site.name, domain: report.site.domain },
    range: { from: range.fromDate.toISOString(), to: range.toDate.toISOString() },
    reports,
    data,
  };
}

async function deliverScheduledReport(report: ScheduledReport, payload: unknown) {
  if (report.channelType === 'webhook') {
    const occurrence = `${report.id}-${(report.nextRunAt ?? report.createdAt).getTime()}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await safeFetch(report.target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': occurrence },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      }, 0);
      await res.body?.cancel();
      if (res.ok) return;
      // Retry one explicit temporary refusal only. A timeout may already have delivered.
      if (attempt === 0 && (res.status === 429 || res.status === 503)) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      throw new Error(`Webhook delivery failed with HTTP ${res.status}`);
    }
    return;
  }

  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  if (!host || !from) {
    throw new Error(`Email report delivery is not configured. Missing ${[!host ? 'SMTP_HOST' : null, !from ? 'SMTP_FROM' : null].filter(Boolean).join(', ')}.`);
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER && process.env.SMTP_PASS
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  await transporter.sendMail({
    from,
    to: report.target,
    subject: `[Pulse] ${report.name}`,
    text: JSON.stringify(payload, null, 2),
  });
}

function nextRunDate(frequency: string) {
  const date = new Date();
  if (frequency === 'daily') date.setDate(date.getDate() + 1);
  else if (frequency === 'monthly') date.setMonth(date.getMonth() + 1);
  else date.setDate(date.getDate() + 7);
  return date;
}
