'use client';

import dynamic from 'next/dynamic';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import { useSiteReport } from '@/components/dashboard/useSiteReport';
import type { getPageDetail } from '@/lib/reports';
import styles from './pages.module.css';

const TrafficHistory = dynamic(() => import('@/components/dashboard/TrafficHistory').then((mod) => mod.TrafficHistory), {
  loading: () => <p className="pulse-empty-state" role="status">Loading chart…</p>,
});

type Detail = Awaited<ReturnType<typeof getPageDetail>>;

function Sources({ title, rows }: { title: string; rows: Detail['referrers'] }) {
  return (
    <section className={styles.sources}>
      <h3>{title}</h3>
      <dl>
        {rows.map(({ name, views }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{views.toLocaleString()} {views === 1 ? 'view' : 'views'}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PageDetails({ pathname, close }: { pathname: string; close: () => void }) {
  const { selectedSite } = useDashboard();
  const report = useSiteReport<Detail>('pages', { pathname });
  const { data, from, to } = report;
  return (
    <WorkspaceDialog title="Page details" onClose={close}>
      <div className={styles.details}>
        <div>
          <code>{pathname || '/'}</code>
          <p>{selectedSite?.domain} · {from}{from !== to && ` – ${to}`}</p>
        </div>
        <ReportContent report={report}>
          {data?.timeseries.length ? <>
            <section>
              <TrafficHistory data={data.timeseries} countsOnly={!!selectedSite?.countedPaths} />
            </section>
            {!selectedSite?.countedPaths && <>
              <Sources title="Top referrers" rows={data.referrers} />
              <Sources title="Devices" rows={data.devices} />
            </>}
          </> : <p>No pageviews for this path in the selected period.</p>}
        </ReportContent>
      </div>
    </WorkspaceDialog>
  );
}
