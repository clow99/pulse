import { notFound } from 'next/navigation';
import { reportSelection } from '@/lib/report-catalog';
import { prisma } from '@/lib/prisma';
import { SharedReports } from '@/components/shared/SharedReports';
import { defaultDateRange } from '@/lib/reports';
import { getReportBundle } from '@/lib/report-bundle';
import { countReportBundle, pageCountPaths } from '@/lib/page-counts';

interface SharePageProps {
  params: Promise<{ token: string }>;
}

export default async function SharedReportPage({ params }: SharePageProps) {
  const { token } = await params;
  const link = await prisma.shareLink.findUnique({
    where: { token },
    include: { site: { select: { name: true, domain: true } }, org: { select: { name: true } } },
  });

  if (!link || link.revokedAt || (link.expiresAt && link.expiresAt <= new Date())) {
    notFound();
  }

  const range = defaultDateRange();
  const reports = reportSelection.safeParse(link.reports).data;
  if (!reports) notFound();
  const bundle = await getReportBundle(reports, link.siteId, range);
  const data = pageCountPaths(link.orgId, link.site.domain) ? countReportBundle(bundle) : bundle;

  return (
    <main className="pulse-public-page">
      <section className="pulse-public-hero">
        <p className="pulse-eyebrow">Shared Pulse report</p>
        <h1 className="pulse-public-title">{link.name}</h1>
        <p className="pulse-page-subtitle">
          {link.site.name || link.site.domain} · Last 30 days · {link.org.name}
        </p>
      </section>

      <SharedReports reports={reports} data={data} />
    </main>
  );
}
