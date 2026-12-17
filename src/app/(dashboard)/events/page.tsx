'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { ReportTable } from '@/components/dashboard/ReportTable';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { useSiteReport } from '@/components/dashboard/useSiteReport';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import styles from './events.module.css';

interface EventRow {
  name: string;
  count: number;
  uniqueTriggers: number;
}

interface EventDetails extends EventRow {
  propertyBreakdown: { key: string; values: { value: string; count: number }[] }[];
}

const columns = [
  { key: 'name', header: 'Event' },
  { key: 'count', header: 'Count' },
  { key: 'uniqueTriggers', header: 'Visits' },
];

function EventProperties({ name, close }: { name: string; close: () => void }) {
  const report = useSiteReport<EventDetails>('events', { name });
  const { data } = report;
  return (
    <WorkspaceDialog title={name} onClose={close}>
      <ReportContent report={report}>
        {data && <div className={styles.properties}>
          <p>{data.count.toLocaleString()} {data.count === 1 ? 'event' : 'events'} · {data.uniqueTriggers.toLocaleString()} {data.uniqueTriggers === 1 ? 'visit' : 'visits'}</p>
          {data.propertyBreakdown.length ? data.propertyBreakdown.map((property) => (
            <details key={property.key}>
              <summary>{property.key}</summary>
              <ul>
                {property.values.map(({ value, count }) => (
                  <li key={value}><span>{value || '(empty)'}</span><strong>{count.toLocaleString()}</strong></li>
                ))}
              </ul>
            </details>
          )) : <p>No properties were recorded for this event.</p>}
        </div>}
      </ReportContent>
    </WorkspaceDialog>
  );
}

export default function EventsPage() {
  const report = useSiteReport<EventRow[]>('events');
  const { siteId, data, from, to } = report;
  const { canManage } = useDashboard();
  const scope = `${siteId}:${from}:${to}`;
  const [details, setDetails] = useState<{ scope: string; name: string }>();
  return (
    <div className="pulse-page">
      <SiteReportHeader title="Events" description="Tracked actions" range={report} />
      <ReportContent report={report}>
        {data?.length ? (
          <ReportTable columns={columns} data={data} label="Tracked events by name"
            onRowClick={(row: EventRow) => setDetails({ scope, name: row.name })} />
        ) : (
          <section className="pulse-overview-state">
            <DashboardIcon name="events" width={30} height={30} />
            <h2>No events in this period</h2>
            <p>Choose a longer date range or check that your site sends custom events when visitors take actions such as signing up.</p>
            {canManage && <Link className="pulse-action-button" href={`/settings/sites?setup=${siteId}`}>Check tracker setup <DashboardIcon name="arrow" /></Link>}
          </section>
        )}
        {details?.scope === scope && <EventProperties name={details.name} close={() => setDetails(undefined)} />}
      </ReportContent>
    </div>
  );
}
