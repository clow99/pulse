import type { ReportKind } from '@/lib/reports';
import { formatAmount } from '@/lib/revenue';
import { REPORT_LABELS } from '@/lib/report-catalog';

type Row = Record<string, unknown>;
type Cell = string | number;

function record(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
}

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.map(record) : [];
}

function count(value: unknown) {
  return Number(value ?? 0).toLocaleString('en-US');
}

function Metrics({ values }: { values: [string, Cell][] }) {
  return (
    <div className="pulse-public-metric-grid">
      {values.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
  );
}

function Ranking({ headings, items, bars = false }: { headings: string[]; items: Cell[][]; bars?: boolean }) {
  if (!items.length) return <p className="pulse-page-subtitle">No results for this period.</p>;
  const top = items.slice(0, 10);
  const max = Math.max(1, ...top.map((item) => Number(item[1])));
  return (
    <table className="pulse-shared-table">
      <thead><tr>{headings.map((text) => <th key={text} scope="col">{text}</th>)}</tr></thead>
      <tbody>{top.map(([name, ...values], index) => (
        <tr key={index}>
          <th scope="row">
            {name}
            {bars && <span className="pulse-share-bar" aria-hidden="true" style={{ width: `${100 * Number(values[0]) / max}%` }} />}
          </th>
          {values.map((value, i) => <td key={i}>{typeof value === 'number' ? count(value) : value}</td>)}
        </tr>
      ))}</tbody>
    </table>
  );
}

function Amounts({ summary }: { summary: Row }) {
  const amounts = rows(summary.byCurrency);
  if (!amounts.length) return <p className="pulse-page-subtitle">No revenue recorded.</p>;
  return amounts.map((row) => (
    <Metrics key={String(row.currency)} values={[
      ['Revenue', formatAmount(String(row.currency), Number(row.totalRevenue))],
      ['Orders', count(row.orders)],
      ['Average order', formatAmount(String(row.currency), Number(row.averageOrderValue))],
    ]} />
  ));
}

function Section({ kind, value }: { kind: ReportKind; value: unknown }) {
  const data = record(value);
  const summary = record(data.summary);
  if (data.collection === 'page_counts') {
    if (data.available === false) return <p className="pulse-page-subtitle">This site collects only public page counts.</p>;
    const list = kind === 'overview' ? rows(data.topPages).slice(0, 5) : rows(data.data);
    return <>
      {kind === 'overview' && <Metrics values={[[ 'Pageviews', count(record(data.stats).pageviews) ]]} />}
      <Ranking headings={['Top pages', 'Views']} bars items={list.map(row => [String(row.pathname), Number(row.views)])} />
    </>;
  }
  switch (kind) {
    case 'overview': {
      const stats = record(data.stats);
      return <>
        <Metrics values={[[ 'Visitors', count(stats.visitors)], ['Pageviews', count(stats.pageviews)], ['Views per visit', count(stats.avgPagesPerVisit)]]} />
        <Ranking headings={['Top pages', 'Views', 'Visitors']} bars items={rows(data.topPages).slice(0, 5).map((r) => [String(r.pathname), Number(r.views), Number(r.visitors)])} />
      </>;
    }
    case 'pages':
      return <Ranking headings={['Top pages', 'Views', 'Visitors']} bars items={rows(data.data).map((r) => [String(r.pathname), Number(r.views), Number(r.visitors)])} />;
    case 'events':
      return <Ranking headings={['Top events', 'Triggers', 'Visits']} bars items={rows(value).map((r) => [String(r.name), Number(r.count), Number(r.uniqueTriggers)])} />;
    case 'acquisition':
      return <Ranking headings={['Source', 'Views', 'Share']} bars items={rows(data.sourceGroups)
        .sort((a, b) => Number(b.count) - Number(a.count))
        .map((r) => [String(r.group).replaceAll('_', ' '), Number(r.count), `${Number(r.percentage).toFixed(1)}%`])} />;
    case 'ai_sources':
      return <>
        <Metrics values={[[ 'AI visitors', count(summary.visitors)], ['Pageviews', count(summary.pageviews)], ['Conversions', count(summary.conversions)]]} />
        <Ranking headings={['Assistant', 'Visitors', 'Events']} bars items={rows(data.sources).map((r) => [String(r.label), Number(r.visitors), Number(r.events)])} />
        <Amounts summary={summary} />
      </>;
    case 'revenue':
      return <Amounts summary={summary} />;
    case 'funnels':
      return <Ranking headings={['Funnel', 'Starts', 'Conversion']} items={rows(value).map((r) => [String(r.name), Number(r.entrants), `${r.conversionRate}%`])} />;
    case 'performance':
      return <Ranking headings={['Metric', 'Samples', '75th percentile']} items={rows(data.metrics).map((r) => [String(r.name), Number(r.count), `${r.p75}${r.name === 'CLS' ? '' : ' ms'}`])} />;
    case 'insights':
      return <Ranking headings={['Active insight', 'Priority']} items={rows(value).map((r) => [String(r.title), String(r.severity)])} />;
    case 'uptime':
    case 'uptime_summary': {
      const status = kind === 'uptime' ? summary : data;
      if (!status.totalChecks) return <p className="pulse-page-subtitle">No checks in this period.</p>;
      return <Metrics values={[
        ['Last status in range', String(status.currentStatus)],
        ['Uptime', `${Number(status.uptimePercentage).toFixed(2)}%`],
        ['Avg. response', status.avgResponseTime == null ? '—' : `${status.avgResponseTime} ms`],
        ['Checks', count(status.totalChecks)],
      ]} />;
    }
  }
}

export function SharedReports({ reports, data }: { reports: ReportKind[]; data: Record<string, unknown> }) {
  return (
    <section className="pulse-shared-grid" aria-label="Report sections">
      {reports.map((kind) => (
        <article key={kind} className="pulse-shared-card">
          <h2>{REPORT_LABELS[kind]}</h2>
          <Section kind={kind} value={data[kind]} />
        </article>
      ))}
    </section>
  );
}
