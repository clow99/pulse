import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';

interface StatusPageProps {
  params: Promise<{ slug: string }>;
}

const statusConfig = {
  up: { label: 'Operational', color: 'var(--pulse-success)' },
  down: { label: 'Down', color: 'var(--pulse-danger)' },
  unknown: { label: 'No data', color: 'var(--pulse-text-muted)' },
};

type ComponentStatus = keyof typeof statusConfig;

export default async function PublicStatusPage({ params }: StatusPageProps) {
  const { slug } = await params;
  const page = await prisma.statusPage.findUnique({
    where: { slug },
    include: {
      components: {
        include: {
          site: {
            include: {
              uptimeChecks: { orderBy: { checkedAt: 'desc' }, take: 30 },
              incidents: { orderBy: { startedAt: 'desc' }, take: 10 },
            },
          },
          service: {
            include: {
              monitors: {
                include: {
                  checks: { orderBy: { checkedAt: 'desc' }, take: 30 },
                  incidents: { orderBy: { startedAt: 'desc' }, take: 10 },
                },
              },
            },
          },
        },
        orderBy: { sortOrder: 'asc' },
      },
    },
  });

  if (!page || !page.enabled) notFound();

  const components = page.components.map((component) => {
    const checks = component.service
      ? component.service.monitors.flatMap((monitor) => monitor.checks).sort((a, b) => b.checkedAt.getTime() - a.checkedAt.getTime()).slice(0, 30)
      : component.site?.uptimeChecks ?? [];
    const incidents = component.service
      ? component.service.monitors.flatMap((monitor) => monitor.incidents).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 10)
      : component.site?.incidents ?? [];
    const lastCheck = checks[0] ?? null;
    const openIncident = incidents.find((incident) => incident.status === 'open') ?? null;
    const status: ComponentStatus = openIncident ? 'down' : lastCheck ? lastCheck.isUp ? 'up' : 'down' : 'unknown';
    const totalChecks = checks.length;
    const upChecks = checks.filter((check) => check.isUp).length;
    const uptime = totalChecks > 0 ? Math.round((upChecks / totalChecks) * 10000) / 100 : null;
    const responseChecks = checks.filter((check) => check.responseTime !== null);
    const avgResponse = responseChecks.length > 0
      ? Math.round(responseChecks.reduce((sum, check) => sum + (check.responseTime ?? 0), 0) / responseChecks.length)
      : null;

    return {
      id: component.id,
      name: component.name,
      status,
      lastCheck,
      uptime,
      avgResponse,
      incidents,
    };
  });

  const overallStatus = components.some((component) => component.status === 'down')
    ? 'down'
    : components.some((component) => component.status === 'unknown')
      ? 'unknown'
      : 'up';
  const overall = statusConfig[overallStatus];
  const activeIncidents = components.flatMap((component) =>
    component.incidents
      .filter((incident) => incident.status === 'open')
      .map((incident) => ({ ...incident, componentName: component.name }))
  );
  const recentIncidents = components.flatMap((component) =>
    component.incidents
      .filter((incident) => incident.status === 'resolved')
      .map((incident) => ({ ...incident, componentName: component.name }))
  ).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 8);

  return (
    <main style={{ minHeight: '100vh', background: 'var(--pulse-bg-primary)', color: 'var(--pulse-text-primary)', padding: '4rem 1.5rem' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <header style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: overall.color, display: 'inline-block' }} />
            <span style={{ color: overall.color, fontWeight: 700 }}>{overall.label}</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 580, letterSpacing: '-.05em', lineHeight: 1.1, margin: 0, overflowWrap: 'anywhere' }}>{page.name}</h1>
          {page.description && (
            <p style={{ color: 'var(--pulse-text-muted)', marginTop: '0.75rem', maxWidth: 640 }}>{page.description}</p>
          )}
        </header>

        {activeIncidents.length > 0 && (
          <section style={{ border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.08)', borderRadius: 8, padding: '1rem', marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1rem', margin: '0 0 0.75rem' }}>Active incidents</h2>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {activeIncidents.map((incident) => (
                <article key={incident.id}>
                  <strong>{incident.componentName}: {incident.title}</strong>
                  {incident.description && <p style={{ color: 'var(--pulse-text-body)', margin: '0.25rem 0 0' }}>{incident.description}</p>}
                  <p style={{ color: 'var(--pulse-text-muted)', fontSize: '0.8125rem', margin: '0.25rem 0 0' }}>
                    Started {incident.startedAt.toLocaleString()}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        <section style={{ display: 'grid', gap: '0.75rem' }}>
          {components.map((component) => {
            const config = statusConfig[component.status];
            return (
              <article
                key={component.id}
                style={{ border: '1px solid var(--pulse-border)', background: 'var(--pulse-bg-card)', borderRadius: 8, padding: '1rem' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: config.color, display: 'inline-block' }} />
                    <strong>{component.name}</strong>
                  </div>
                  <span style={{ color: config.color, fontSize: '0.875rem', fontWeight: 700 }}>{config.label}</span>
                </div>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', color: 'var(--pulse-text-muted)', fontSize: '0.8125rem', marginTop: '0.75rem' }}>
                  <span>30-check uptime: {component.uptime === null ? 'No data' : `${component.uptime.toFixed(2)}%`}</span>
                  <span>Avg response: {component.avgResponse === null ? 'No data' : `${component.avgResponse}ms`}</span>
                  <span>Last check: {component.lastCheck ? component.lastCheck.checkedAt.toLocaleString() : 'No data'}</span>
                </div>
              </article>
            );
          })}
        </section>

        <section style={{ marginTop: '1.5rem', border: '1px solid var(--pulse-border)', background: 'var(--pulse-bg-card)', borderRadius: 8, padding: '1rem' }}>
          <h2 style={{ fontSize: '1rem', margin: '0 0 0.75rem' }}>Incident history</h2>
          {recentIncidents.length === 0 ? (
            <p style={{ color: 'var(--pulse-text-muted)', margin: 0 }}>No resolved incidents in the recent history.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {recentIncidents.map((incident) => (
                <article key={incident.id} style={{ display: 'grid', gap: '0.25rem' }}>
                  <strong>{incident.componentName}: {incident.title}</strong>
                  <span style={{ color: 'var(--pulse-text-muted)', fontSize: '0.8125rem' }}>
                    Resolved {incident.resolvedAt ? incident.resolvedAt.toLocaleString() : 'recently'} · Started {incident.startedAt.toLocaleString()}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
