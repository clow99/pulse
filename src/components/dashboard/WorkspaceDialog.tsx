'use client';

import { useLayoutEffect, useId, useRef, type ReactNode } from 'react';
import { DashboardIcon } from './DashboardIcon';
import styles from './WorkspaceDialog.module.css';

export function WorkspaceDialog({ title, children, busy, onClose }: {
  title: string;
  children: ReactNode;
  busy?: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    panel.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    return () => panel.close();
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      onClick={(event) => {
        if (busy || event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) onClose();
      }}>
      <header>
        <h2 id={heading}>{title}</h2>
        <button type="button" aria-label="Close dialog" disabled={busy} onClick={onClose}><DashboardIcon name="close" /></button>
      </header>
      {children}
    </dialog>
  );
}
