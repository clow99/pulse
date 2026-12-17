'use client';

import { useEffect, useRef, useState } from 'react';
import { PulseLogo } from '@/components/brand/PulseLogo';
import { SiteSwitcher } from '@/components/shared/SiteSwitcher';
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { DashboardIcon } from './DashboardIcon';
import { reportDescription } from './PageCountReport';

interface Site {
  id: string;
  name: string;
  domain: string;
  countedPaths?: number;
}
interface SidebarProps {
  orgName: string;
  sites: Site[];
  selectedSiteId?: string;
  workspaceWide: boolean;
}

const sections = [
  { label: 'Workspace', items: [['portfolio', 'Portfolio'], ['settings/sites', 'Sites']] },
  {
    label: 'Analytics',
    items: [
      ['overview', 'Overview'],
      ['pages', 'Pages'],
      ['events', 'Events'],
      ['funnels', 'Funnels'],
      ['acquisition', 'Acquisition'],
      ['technology', 'Technology'],
      ['revenue', 'Revenue'],
    ],
  },
  {
    label: 'Monitoring',
    items: [
      ['uptime', 'Uptime'],
      ['performance', 'Performance'],
      ['insights', 'Insights'],
    ],
  },
];

export function Sidebar({ orgName, sites, selectedSiteId, workspaceWide }: SidebarProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const requestedSite = params.get('siteId');
  const siteId = selectedSiteId ?? sites[0]?.id;
  const countsOnly = !!sites.find(site => site.id === selectedSiteId)?.countedPaths;

  useEffect(() => {
    if (workspaceWide || !siteId || requestedSite === siteId) return;
    const next = new URLSearchParams(params.toString());
    next.set('siteId', siteId);
    router.replace(`${pathname}?${next}`, { scroll: false });
  }, [siteId, requestedSite, params, pathname, router, workspaceWide]);

  useEffect(() => {
    if (!open) return;
    const panel = drawer.current!;
    const trigger = menuButton.current;
    const content = document.getElementById('dashboard-content');
    const assistant = document.getElementById('dashboard-assistant');
    const oldOverflow = document.body.style.overflow;
    const oldInert = content?.inert ?? false;
    const oldAssistantInert = assistant?.inert ?? false;
    document.body.style.overflow = 'hidden';
    if (content) content.inert = true;
    if (assistant) assistant.inert = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const focusable = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], select:not(:disabled)',
        ),
      ).filter(
        (el) =>
          el.getClientRects().length > 0 &&
          getComputedStyle(el).visibility === 'visible',
      );
    const initialFocus = requestAnimationFrame(() =>
      focusable()[0]?.focus({ preventScroll: true }),
    );
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key !== 'Tab') return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      const outside = !panel.contains(document.activeElement);
      if (event.shiftKey && (outside || document.activeElement === first)) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault();
        first?.focus();
      }
    };
    const handleResize = () => {
      if (window.innerWidth >= 768) setOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleResize);
    return () => {
      document.body.style.overflow = oldOverflow;
      cancelAnimationFrame(initialFocus);
      if (content) content.inert = oldInert;
      if (assistant) assistant.inert = oldAssistantInert;
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleResize);
      trigger?.focus();
    };
  }, [open]);

  function reportHref(path: string) {
    const next = new URLSearchParams();
    if (path === 'portfolio' || path === 'settings/sites') return `/${path}`;
    if (siteId && (path !== 'settings' || selectedSiteId)) next.set('siteId', siteId);
    for (const key of ['from', 'to']) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    return `/${path}${next.size ? `?${next}` : ''}`;
  }

  return (
    <>
      <header className="pulse-workspace-bar" inert={open}>
        <Link className="pulse-mobile-brand" href={reportHref('overview')} aria-label="Pulse overview">
          <PulseLogo width={78} />
        </Link>
        <button
          ref={menuButton}
          type="button"
          className="pulse-icon-button pulse-menu-trigger"
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="pulse-navigation"
          onClick={() => setOpen(true)}
        >
          <DashboardIcon name="menu" />
        </button>
        <span className="pulse-workspace-label" title={orgName}>
          <span>{orgName}</span>
        </span>
        <SiteSwitcher sites={sites} currentSiteId={selectedSiteId ?? ''}
          destination={workspaceWide && !['/settings/reports', '/settings/monitoring'].includes(pathname) ? '/overview' : pathname} />
        <Link href={reportHref('settings/sites')} className="pulse-manage-sites" aria-label="Manage sites" title="Manage sites">
          <DashboardIcon name="settings" width={16} height={16} />
        </Link>
      </header>
      {open && (
        <div
          className="pulse-sidebar-backdrop"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={drawer}
        id="pulse-navigation"
        className={`pulse-sidebar ${open ? 'is-open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div className="pulse-sidebar-brand">
          <Link
            href={reportHref('overview')}
            aria-label="Pulse overview"
            onClick={() => setOpen(false)}
          >
            <PulseLogo width={91} priority />
          </Link>
          <button
            className="pulse-icon-button pulse-sidebar-close"
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <DashboardIcon name="close" />
          </button>
        </div>
        <nav className="pulse-sidebar-nav" aria-label="Main navigation">
          {sections.map((section) => (
            <div key={section.label} className="pulse-nav-section">
              <p>{section.label}</p>
              {section.items.filter(([path]) => !countsOnly || !reportDescription(`/${path}`)).map(([path, label]) => (
                <Link
                  key={path}
                  href={reportHref(path)}
                  aria-current={
                    pathname === `/${path}`
                      ? 'page'
                      : path === 'portfolio' &&
                          pathname.startsWith('/projects/')
                        ? true
                        : undefined
                  }
                  onClick={() => setOpen(false)}
                >
                  <DashboardIcon name={path === 'settings/sites' ? 'globe' : path} />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="pulse-sidebar-footer">
          <Link
            href={reportHref('settings')}
            aria-current={pathname.startsWith('/settings') && pathname !== '/settings/sites' ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <DashboardIcon name="settings" />
            Settings
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
          >
            <DashboardIcon name="logout" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
