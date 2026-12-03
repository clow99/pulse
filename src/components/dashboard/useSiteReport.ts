'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { reportDateRange } from '@/lib/report-date-range';
import { useReportDateRange } from './useReportDateRange';

export function useSiteReport<T>(report: string) {
  const siteId = useSearchParams().get('siteId') ?? '';
  const range = useReportDateRange();
  const query = new URLSearchParams({ siteId, ...reportDateRange(range.from, range.to) });
  const url = siteId ? `/api/reports/${report}?${query}` : '';
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ url: string; revision: number; data?: T; error?: string }>();

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error('Report unavailable');
        const data: T = await response.json();
        if (!controller.signal.aborted) setResult({ url, revision, data });
      } catch {
        if (!controller.signal.aborted) setResult({ url, revision, error: 'The report could not be loaded.' });
      }
    }
    void load();
    return () => controller.abort();
  }, [url, revision]);

  const current = result?.url === url && result.revision === revision ? result : undefined;
  return { ...range, siteId, loading: !!url && !current, data: current?.data, error: current?.error, retry: () => setRevision((n) => n + 1) };
}
