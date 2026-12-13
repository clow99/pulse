import type { Metadata } from 'next';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { PreviewPageFrame } from '@/components/demo/PreviewPageFrame';
import shared from '@/components/demo/PreviewPage.module.css';
import Link from 'next/link';
import styles from './pricing.module.css';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Review Pulse private-preview deployment options. No public purchase or fixed-price offer is available.',
  alternates: {
    canonical: '/pricing',
  },
  openGraph: {
    type: 'website',
    url: '/pricing',
    siteName: 'Pulse',
    title: 'Pulse pricing',
    description:
      'Review Pulse private-preview deployment options. No public purchase or fixed-price offer is available.',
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
    title: 'Pulse pricing',
    description:
      'Review Pulse private-preview deployment options. No public purchase or fixed-price offer is available.',
    images: ['/opengraph-image'],
  },
};

export default function PricingPage() {
  return (
    <PreviewPageFrame>
      <section className={shared.hero} aria-labelledby="pricing-title">
        <p className={shared.kicker}>Pricing &amp; availability</p>
        <h1 id="pricing-title" className={shared.title}>Two ways to <em>evaluate Pulse.</em></h1>
        <p className={shared.lede}>
          Invited teams can evaluate a hosted workspace or run Pulse on their own
          infrastructure. Scope, capacity, support and future pricing are reviewed
          privately with each participant.
        </p>
      </section>

      <div className={`${shared.section} ${shared.panel}`}>
        <table className={styles.comparison}>
          <caption>Private-preview deployment options</caption>
          <thead>
            <tr>
              <th scope="col">Deployment</th>
              <th scope="col">
                <DashboardIcon name="globe" />
                Hosted
              </th>
              <th scope="col">
                <DashboardIcon name="technology" />
                Self-managed
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Workspace</th>
              <td>Hosted Pulse environment</td>
              <td>Docker on your infrastructure</td>
            </tr>
            <tr>
              <th scope="row">Data</th>
              <td>Hosted tracker and database</td>
              <td>Your PostgreSQL database and backups</td>
            </tr>
            <tr>
              <th scope="row">Reporting</th>
              <td>Traffic, conversion, uptime and agent reports</td>
              <td>Traffic, conversion, uptime and agent reports</td>
            </tr>
            <tr>
              <th scope="row">Evaluation</th>
              <td><Link className={shared.textLink} href="/demo">Access details <DashboardIcon name="arrow" /></Link></td>
              <td><Link className={shared.textLink} href="/self-host">Requirements <DashboardIcon name="arrow" /></Link></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className={shared.footerCallout}>
        <p>Public registration and purchasing are closed during the private preview.</p>
        <Link className={shared.textLink} href="/login">Invited? Sign in <DashboardIcon name="arrow" /></Link>
      </div>
    </PreviewPageFrame>
  );
}
