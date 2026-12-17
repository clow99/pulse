'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PulseLogo } from './brand/PulseLogo';
import styles from './SiteFooter.module.css';

const policies = [
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/accessibility', label: 'Accessibility' },
];

export function SiteFooter() {
  const pathname = usePathname();
  const home = pathname === '/';

  return (
    <footer
      id={home ? 'landing-footer' : undefined}
      className={home ? styles.landing : styles.compact}
      aria-label="Website information"
    >
      <div className={styles.credit}>
        <Link href="/" aria-label="Pulse home">
          <PulseLogo width={home ? 96 : 64} decorative />
        </Link>
        <span>by Cameron Low</span>
      </div>
      <div className={styles.links}>
        {home && (
          <nav aria-label="Footer navigation" className={styles.product}>
            <a href="#product">Product tour</a>
            <Link href="/self-host">Self-hosting</Link>
            <Link href="/demo">Preview access</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        )}
        <nav aria-label="Policies">
          {policies.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
