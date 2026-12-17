'use client';

import { useEffect, useState } from 'react';
import { useDashboard } from './DashboardShell';
import { reportDateRange } from '@/lib/report-date-range';
import { useReportDateRange } from './useReportDateRange';

export function useSiteReport<T>(report: string, filters?: Record<string, string>) {
  const siteId = useDashboard().selectedSite?.id ?? '';
  const range = useReportDateRange();
  const query = new URLSearchParams({ ...filters, siteId, ...reportDateRange(range.from, range.to) });
  const url = siteId ? `/api/reports/${report}?${query}` : '';
  const scope = `${report}:${siteId}:${range.from}:${range.to}`;
  const resource = useDashboardResource<T>(url, scope);
  return { ...range, siteId, ...resource };
}

export function useDashboardResource<T>(url: string, scope = url) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ scope: string; url: string; revision: number; data?: T; error?: string }>();

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          if (!controller.signal.aborted) setResult({ scope, url, revision, error: response.status === 401
            ? 'Your session has expired. Sign in again to view reports.'
            : 'The report could not be loaded.' });
          return;
        }
        const data: T = await response.json();
        if (!controller.signal.aborted) setResult({ scope, url, revision, data });
      } catch {
        if (!controller.signal.aborted) setResult({ scope, url, revision, error: 'The report could not be loaded.' });
      }
    }
    void load();
    return () => controller.abort();
  }, [url, revision, scope]);

  const current = result?.url === url && result.revision === revision ? result : undefined;
  // Retain table geometry during sorting and pagination only within the same report.
  const previousData = !current && result?.scope === scope ? result.data : undefined;
  return { loading: !!url && !current, data: current?.data, previousData, error: current?.error, retry: () => setRevision((n) => n + 1) };
}
