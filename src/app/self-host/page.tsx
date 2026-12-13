import type { Metadata } from 'next';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { PreviewPageFrame } from '@/components/demo/PreviewPageFrame';
import shared from '@/components/demo/PreviewPage.module.css';
import Link from 'next/link';
import styles from './self-host.module.css';


export const metadata: Metadata = {
  title: 'Self-hosting — Coming soon',
  description:
    'Preview the expected Pulse self-hosting architecture, operational requirements, and private-preview access status.',
  alternates: {
    canonical: '/self-host',
  },
  openGraph: {
    type: 'website',
    url: '/self-host',
    siteName: 'Pulse',
    title: 'Pulse self-hosting — Coming soon',
    description:
      'Preview the expected Pulse self-hosting architecture, operational requirements, and private-preview access status.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Pulse analytics overview on a dark telemetry background',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pulse self-hosting — Coming soon',
    description:
      'Preview the expected Pulse self-hosting architecture, operational requirements, and private-preview access status.',
    images: ['/opengraph-image'],
  },
};

const requestPath = [
  { icon: 'globe', title: 'Your domain', detail: 'HTTPS at your reverse proxy' },
  { icon: 'overview', title: 'Pulse application', detail: 'Dashboard, tracker and report API' },
  { icon: 'portfolio', title: 'PostgreSQL', detail: 'Analytics, monitoring and audit records' },
];

const responsibilities = [
  {
    title: 'Runtime & network',
    detail: 'Run the application container on a Docker-compatible Linux host. Point your domain to the reverse proxy and manage TLS certificates.',
  },
  {
    title: 'Data & recovery',
    detail: 'Operate PostgreSQL, keep backups and test restores. The planned release process runs database migrations before replacing the application container.',
  },
  {
    title: 'Scheduled jobs',
    detail: 'Use cron, systemd timers or another external scheduler for uptime checks, insights and scheduled reports.',
  },
  {
    title: 'Optional integrations',
    detail: 'Supply and rotate your own SMTP and AI-provider credentials when you enable email delivery or AI-assisted reports.',
  },
];

export default function SelfHostPage() {
  return (
    <PreviewPageFrame>
      <section className={shared.heroSplit} aria-labelledby="hosting-title">
        <div className={shared.heroCopy}>
          <p className={shared.kicker}>Self-hosting · In development</p>
          <h1 id="hosting-title" className={shared.title}>Run Pulse on your <em>infrastructure.</em></h1>
          <p className={shared.lede}>
            The planned self-managed release pairs a Docker application with
            PostgreSQL. Your team controls the domain, database and job schedule.
            Public installation packages and instructions are still in preparation.
          </p>
          <div className={shared.actions}>
            <Link className={shared.action} href="/demo">
              Preview access <DashboardIcon name="arrow" />
            </Link>
            <a className={shared.textLink} href="#requirements">
              Review requirements <DashboardIcon name="arrow" />
            </a>
          </div>
        </div>

        <figure className={`${shared.panel} ${styles.architecture}`}>
          <figcaption className={shared.panelLabel}>Expected request path</figcaption>
          <ol className={styles.route}>
            {requestPath.map((step) => (
              <li key={step.title}>
                <span className={styles.nodeIcon}><DashboardIcon name={step.icon} /></span>
                <span><strong>{step.title}</strong><small>{step.detail}</small></span>
              </li>
            ))}
          </ol>
        </figure>
      </section>

      <section id="requirements" className={`${shared.section} ${styles.requirements}`} aria-labelledby="requirements-title">
        <h2 id="requirements-title" className={shared.sectionTitle}>What you’ll operate</h2>
        <dl className={styles.requirementsList}>
          {responsibilities.map(({ title, detail }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className={shared.footerCallout}>
        <p>Pulse also offers a hosted evaluation for invited teams.</p>
        <Link className={shared.textLink} href="/pricing">Compare deployment options <DashboardIcon name="arrow" /></Link>
      </div>
    </PreviewPageFrame>
  );
}
