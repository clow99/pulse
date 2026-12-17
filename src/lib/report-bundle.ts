import { getReportData, type ReportKind, type ReportRange } from './reports';

// Each report can already issue multiple database queries in parallel.
// Bound concurrent reports without changing the requested output order.
const batchSize = 2;

export async function getReportBundle(
  reports: readonly ReportKind[],
  siteId: string,
  range: ReportRange,
  ...filters: [options?: Parameters<typeof getReportData>[3]]
) {
  const entries = [];
  for (let i = 0; i < reports.length; i += batchSize) {
    const batch = reports.slice(i, i + batchSize);
    const results = await Promise.all(batch.map(async (kind) =>
      [kind, await getReportData(kind, siteId, range, ...filters)] as const));
    entries.push(...results);
  }
  return Object.fromEntries(entries);
}
