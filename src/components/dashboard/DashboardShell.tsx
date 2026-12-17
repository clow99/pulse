'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext } from 'react';
import type { OrgRole } from '@prisma/client';
import { Sidebar } from './Sidebar';
import { AIChatPanel } from './AIChatPanel';
import { PageCountReport, reportDescription } from './PageCountReport';

interface DashboardSite {
  id: string;
  name: string;
  domain: string;
  collectWebVitals: boolean;
  countedPaths?: number;
}

const DashboardContext = createContext<{
  sites: DashboardSite[];
  selectedSite?: DashboardSite;
  orgId: string;
  orgName: string;
  canManage: boolean;
  isOwner: boolean;
}>({ sites: [], orgId: '', orgName: '', canManage: false, isOwner: false });
export const useDashboard = () => useContext(DashboardContext);

export function DashboardShell({
  children,
  orgId,
  orgName,
  sites,
  role,
}: {
  children: React.ReactNode;
  orgId: string;
  orgName: string;
  sites: DashboardSite[];
  role: OrgRole;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedSiteId = searchParams.get('siteId');
  const workspaceWide = pathname === '/portfolio' || pathname.startsWith('/settings') || pathname.startsWith('/projects/');
  const selectedSite = sites.find((site) => site.id === requestedSiteId) ?? (workspaceWide ? undefined : sites[0]);
  const canManage = role === 'owner' || role === 'admin';
  const description = selectedSite?.countedPaths ? reportDescription(pathname) : undefined;
  return (
    <DashboardContext.Provider value={{ sites, selectedSite, orgId, orgName, canManage, isOwner: role === 'owner' }}>
      <div className="pulse-dashboard-layout">
        <a className="pulse-dashboard-skip" href="#dashboard-content">
          Skip to content
        </a>
        <Sidebar
          orgName={orgName}
          sites={sites}
          selectedSiteId={selectedSite?.id}
          workspaceWide={workspaceWide}
        />
        <main id="dashboard-content" className="dashboard-main" tabIndex={-1}>
          {selectedSite && description
            ? <PageCountReport description={description} siteId={selectedSite.id} canManage={canManage} />
            : children}
        </main>
        <div id="dashboard-assistant">
          {selectedSite && <AIChatPanel key={selectedSite.id} siteId={selectedSite.id} />}
        </div>
      </div>
    </DashboardContext.Provider>
  );
}
