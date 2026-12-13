import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { PreviewPageFrame } from '@/components/demo/PreviewPageFrame';
import shared from '@/components/demo/PreviewPage.module.css';
import styles from './preview.module.css';

export const metadata: Metadata = {
  title: 'Private preview',
  description: 'Pulse access is currently coordinated through a private preview.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function DemoPage() {
  return (
    <PreviewPageFrame>
      <section className={shared.heroSplit} aria-labelledby="access-title">
        <div className={shared.heroCopy}>
          <p className={shared.kicker}>Private preview</p>
          <h1 className={shared.title} id="access-title">Access by <em>invitation.</em></h1>
          <p className={shared.lede}>
            Invited teams can evaluate Pulse in a hosted or self-managed workspace.
            Sign in with your invited account. The public product tour uses
            illustrative data and is open to everyone.
          </p>
          <div className={shared.actions}>
            <Link className={shared.action} href="/login">
              Sign in to Pulse <DashboardIcon name="arrow" />
            </Link>
          </div>
        </div>
        <div className={shared.panel}>
          <h2 className={shared.panelLabel}>What you can explore</h2>
          <ul className={styles.resources}>
            <li>
              <Link href="/#product">
                <DashboardIcon name="overview" />
                <span><strong>Product tour</strong><small>Reports with illustrative data</small></span>
                <DashboardIcon name="arrow" />
              </Link>
            </li>
            <li>
              <Link href="/pricing">
                <DashboardIcon name="portfolio" />
                <span><strong>Deployment options</strong><small>Hosted and self-managed evaluation</small></span>
                <DashboardIcon name="arrow" />
              </Link>
            </li>
            <li>
              <Link href="/self-host">
                <DashboardIcon name="technology" />
                <span><strong>Self-hosting requirements</strong><small>Runtime, storage and operations</small></span>
                <DashboardIcon name="arrow" />
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </PreviewPageFrame>
  );
}
