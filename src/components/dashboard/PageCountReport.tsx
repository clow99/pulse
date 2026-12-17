'use client';

import Link from 'next/link';
import { DashboardIcon } from './DashboardIcon';
import { SiteReportHeader } from './SiteReportHeader';
import { useReportDateRange } from './useReportDateRange';

const descriptions = new Map([
  ['/acquisition', ['Acquisition', 'Referrers and campaign tags are excluded from page counts.']],
  ['/technology', ['Technology', 'Pulse does not receive browser, device, location or language details for this site.']],
  ['/events', ['Events', 'The site counts public page loads without recording clicks, form submissions or other actions.']],
  ['/performance', ['Performance', 'Web Vitals need browser measurements. Server response times are available in Uptime.']],
  ['/revenue', ['Revenue', 'The server counts public pages without collecting transactions or order information.']],
  ['/funnels', ['Funnels', 'Funnels require linked actions. Each page count is independent, so Pulse cannot reconstruct a visit.']],
]);

export function reportDescription(path: string) {
  return descriptions.get(path);
}

export function PageCountReport({ siteId, description, canManage }: {
  siteId: string; description: string[]; canManage: boolean;
}) {
  const { from, to } = useReportDateRange();
  const params = new URLSearchParams({ siteId, from, to });
  const [title, reason] = description;
  return (
    <div className="pulse-page">
      <SiteReportHeader title={title} description="Server-side page counts" />
      <section className="pulse-overview-state">
        <DashboardIcon name="pages" width={32} height={32} />
        <h2>This site measures public page loads</h2>
        <p>{reason}</p>
        <Link className="pulse-action-button primary" href={`/pages?${params}`}>View pages <DashboardIcon name="arrow" /></Link>
        <Link className="pulse-action-button" href={`/uptime?${params}`}>View uptime</Link>
        {canManage && <Link className="pulse-action-button" href={`/settings/sites?setup=${siteId}`}>Check coverage</Link>}
      </section>
    </div>
  );
}
