'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { PulseLogo } from '@/components/brand/PulseLogo';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import styles from './landing.module.css';

export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const desktop = window.matchMedia('(min-width: 901px)');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnDesktop = () => {
      if (desktop.matches) dialog?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', closeOnDesktop);
    };
  }, [open]);

  const close = () => dialogRef.current?.close();

  return (
    <div className={styles.mobileMenuRoot}>
      <button
        type="button"
        className={styles.menuTrigger}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls="landing-mobile-menu"
        aria-label="Open navigation menu"
        onClick={() => {
          dialogRef.current?.showModal();
          setOpen(true);
        }}
      >
        <DashboardIcon name="menu" width={21} height={21} />
      </button>
      <dialog
        ref={dialogRef}
        id="landing-mobile-menu"
        className={styles.mobileMenuPanel}
        aria-label="Main navigation"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right) close();
        }}
      >
        <div className={styles.mobileMenuHeader}>
          <PulseLogo width={88} />
          <button
            type="button"
            className={styles.menuTrigger}
            aria-label="Close navigation menu"
            onClick={close}
          >
            <DashboardIcon name="close" />
          </button>
        </div>
        <nav className={styles.mobileMenuNav} aria-label="Mobile navigation">
          {[...links, { label: 'Questions', href: '/#questions' }].map((link) => (
            <Link key={link.href} href={link.href} onClick={close}>
              {link.label} <DashboardIcon name="arrow" width={16} height={16} />
            </Link>
          ))}
        </nav>
        <div className={styles.mobileMenuActions}>
          <Link href="/demo" className={styles.primaryButton} onClick={close}>
            Preview access
          </Link>
          <Link href="/login" className={styles.secondaryButton} onClick={close}>
            Sign in
          </Link>
        </div>
      </dialog>
    </div>
  );
}
