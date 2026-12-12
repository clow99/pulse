import { z } from 'zod';
import type { ReportKind } from './reports';

export const PRODUCT_REPORTS = [
  'overview',
  'pages',
  'events',
  'acquisition',
  'ai_sources',
  'revenue',
  'funnels',
  'performance',
  'insights',
  'uptime',
  'uptime_summary',
] as const satisfies readonly ReportKind[];

export const REPORT_LABELS: Record<ReportKind, string> = {
  overview: 'Overview', pages: 'Pages', events: 'Events', acquisition: 'Acquisition',
  ai_sources: 'AI sources', revenue: 'Revenue', funnels: 'Funnels', performance: 'Performance',
  insights: 'Insights', uptime: 'Uptime', uptime_summary: 'Uptime summary',
};

export const DEFAULT_SHARED_REPORTS = [
  'overview',
  'acquisition',
  'ai_sources',
  'revenue',
  'uptime_summary',
] as const satisfies readonly ReportKind[];

export function normalizeProductReport(value: string): ReportKind | null {
  const normalized = value.trim().replace(/-/g, '_');
  return (PRODUCT_REPORTS as readonly string[]).includes(normalized)
    ? (normalized as ReportKind)
    : null;
}

export const reportSelection = z.array(z.string()).min(1, 'Choose at least one report.').transform((values, ctx) => {
  const selected = new Set<ReportKind>();
  for (const value of values) {
    const report = normalizeProductReport(value);
    if (!report) {
      ctx.addIssue({ code: 'custom', message: 'Unknown report selection.' });
      return z.NEVER;
    }
    selected.add(report);
  }
  return [...selected];
});

export function parseReportList(value?: string | null) {
  if (value == null) return [...DEFAULT_SHARED_REPORTS];
  return reportSelection.safeParse(value.split(',')).data ?? [];
}
