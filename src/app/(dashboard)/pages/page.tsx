'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useReportDateRange } from '@/components/dashboard/useReportDateRange';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { ReportTable, type ReportTableColumn } from '@/components/dashboard/ReportTable';
import { useSiteReport } from '@/components/dashboard/useSiteReport';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { PageDetails } from './PageDetails';
import styles from './pages.module.css';

interface PagesResponse {
  data: { pathname: string; views: number; visitors: number }[];
  total: number;
  page: number;
  limit: number;
  views: number;
  visitors: number;
}

function PageTraffic() {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pathname, setPathname] = useState<string>();
  const [sort, setSort] = useState('views');
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc');
  const { siteId, data: current, previousData, loading, error, retry } = useSiteReport<PagesResponse>('pages', {
    page: String(page), limit: '20', sort, direction, ...(search ? { search } : {}),
  });
  const { canManage, selectedSite } = useDashboard();
  const countsOnly = !!selectedSite?.countedPaths;
  const data = current ?? previousData;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  function clearSearch() {
    setInput('');
    setSearch('');
    setPage(1);
  }
  const columns: ReportTableColumn[] = [
    {
      key: 'pathname', header: 'Path', sortable: true,
      render: (value) => (
        <button type="button" className={styles.pathButton} aria-haspopup="dialog"
          aria-label={`View traffic for ${String(value) || '/'}`} onClick={() => setPathname(String(value))}>
          <code className={styles.path}>{String(value) || '/'}</code>
          <DashboardIcon name="analytics" width={14} height={14} />
        </button>
      ),
    },
    { key: 'views', header: 'Views', sortable: true },
    ...(countsOnly ? [] : [{ key: 'visitors', header: 'Visitors', sortable: true }]),
    {
      key: 'share', header: 'Share',
      render: (_, row) => {
        const share = data?.views ? 100 * Number(row.views) / data.views : 0;
        const percent = share > 0 && share < .1 ? '<0.1%' : `${share.toFixed(1)}%`;
        return (
          <span className={styles.share} title={`${percent} of matching pageviews`}>
            <span aria-hidden="true"><i style={{ width: `${share}%` }} /></span>
            {percent}
          </span>
        );
      },
    },
  ];
  return (
    <>
      <form className={styles.toolbar} role="search" onSubmit={(event) => {
        event.preventDefault();
        setSearch(input.trim());
        setPage(1);
      }}>
        <label>
          <DashboardIcon name="search" />
          <input type="search" value={input} aria-label="Page path" placeholder="Filter by page path" maxLength={200}
            onChange={(event) => { setInput(event.target.value); if (!event.target.value) clearSearch(); }} />
        </label>
        <button className="pulse-action-button" type="submit">Search</button>
        {search && <button className={styles.clear} type="button" onClick={clearSearch}>Clear filter</button>}
        <span role="status" className={styles.total} aria-busy={loading}>
          {data && <>
            <span><b>{data.total.toLocaleString()}</b> {data.total === 1 ? 'path' : 'paths'}</span>
            <span><b>{data.views.toLocaleString()}</b> {data.views === 1 ? 'view' : 'views'}</span>
            {!countsOnly && <span><b>{data.visitors.toLocaleString()}</b> {data.visitors === 1 ? 'visitor' : 'visitors'}</span>}
          </>}
        </span>
      </form>
      {error ? (
        <div className="pulse-report-notice" role="alert">
          <span>{error}</span><button type="button" onClick={retry}>Try again</button>
        </div>
      ) : (
        <ReportTable
          columns={columns}
          data={data?.data ?? []}
          onSort={(key, next) => { setSort(key); setDirection(next); setPage(1); }}
          sortKey={sort}
          sortDir={direction}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          loading={loading}
          label="Page traffic results"
          emptyTitle={search ? 'No paths match your search' : 'No pageviews in this period'}
          emptyDescription={search ? 'Try another path or clear your filter.' : 'Try a longer date range. If this site is new, check that the tracker is sending pageviews.'}
          emptyAction={search
            ? <button className="pulse-action-button" type="button" onClick={clearSearch}>Show all paths</button>
            : canManage && <Link className="pulse-action-button" href={`/settings/sites?setup=${siteId}`}>Check tracker setup <DashboardIcon name="arrow" /></Link>}
        />
      )}
      {!!data?.total && <p className={styles.note}>
        Share is the percentage of {search ? 'matching ' : ''}pageviews in this period. {countsOnly ? 'Pulse counts public page loads without identifying visitors.' : 'Visitor estimates count each visit once across all matching paths.'}
      </p>}
      {pathname !== undefined && <PageDetails pathname={pathname} close={() => setPathname(undefined)} />}
    </>
  );
}

export default function PagesPage() {
  const { selectedSite: site } = useDashboard();
  const range = useReportDateRange();
  return (
    <div className={`pulse-page ${styles.page}`}>
      <SiteReportHeader title="Pages" description={site?.countedPaths ? 'Server-side page counts' : 'Page traffic'} range={range} />
      {!site ? (
        <section className="pulse-overview-state">
          <DashboardIcon name="pages" width={32} height={32} />
          <h2>Connect a website to explore its pages</h2>
          <p>Add a website and install the tracker to start collecting page visits.</p>
          <Link className="pulse-action-button primary" href="/settings/sites">Manage sites</Link>
        </section>
      ) : <PageTraffic key={`${site.id}:${range.from}:${range.to}`} />}
    </div>
  );
}
