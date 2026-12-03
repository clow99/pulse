import type { ReactNode } from 'react';
import { LandingHeader } from '@/components/landing/LandingHeader';
import landing from '@/components/landing/landing.module.css';
import styles from './PreviewPage.module.css';

export function PreviewPageFrame({ children }: { children: ReactNode }) {
  return (
    <div className={landing.landingShell}>
      <a href="#preview-content" className={landing.skipLink}>Skip to content</a>
      <LandingHeader />
      <main id="preview-content" tabIndex={-1} className={styles.page}>
        {children}
      </main>
    </div>
  );
}
