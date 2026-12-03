import type { Metadata } from 'next';
import Link from 'next/link';
import { PulseLogo } from '@/components/brand/PulseLogo';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import styles from './account.module.css';

export const metadata: Metadata = { title: 'Account access' };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <a href="#account" className="pulse-policy-skip">Skip to account access</a>
      <header className={styles.header}>
        <Link href="/" aria-label="Pulse home"><PulseLogo width={108} priority /></Link>
        <Link className={styles.homeLink} href="/">Back to home <span aria-hidden="true">↗</span></Link>
      </header>
      <div className={styles.layout}>
        <main id="account" tabIndex={-1} className={styles.account}>
          {children}
          <p className={styles.notice}>
            We use your account and provider information to sign you in. Read our{' '}
            <Link href="/privacy">privacy notice</Link> and <Link href="/terms">terms</Link>.
          </p>
        </main>
        <aside className={styles.tour} aria-label="Public product tour">
          <div className={styles.tourContent}>
            <h2>Inside Pulse</h2>
            <p>Explore traffic, acquisition and uptime reports with sample data.</p>
            <Link href="/#product">Open the product tour <DashboardIcon name="arrow" /></Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
