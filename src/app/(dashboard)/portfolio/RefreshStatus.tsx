'use client';

import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import styles from './workspace.module.css';

export function RefreshStatus() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    function refreshVisible() {
      if (document.visibilityState === 'visible') startTransition(() => router.refresh());
    }
    const timer = window.setInterval(refreshVisible, 60_000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [router]);

  return (
    <button type="button" className={`pulse-icon-button ${styles.refresh}`} aria-label="Refresh status" title="Refresh status"
      disabled={pending} aria-busy={pending} onClick={() => startTransition(() => router.refresh())}>
      <DashboardIcon name="refresh" />
    </button>
  );
}
