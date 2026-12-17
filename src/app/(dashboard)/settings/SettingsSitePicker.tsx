'use client';

import { useSearchParams } from 'next/navigation';

interface SiteChoice {
  id: string;
  name: string;
  domain: string;
  active: boolean;
}

// The workspace switcher and the settings forms share the same URL selection.
export function useSettingsSite<T extends SiteChoice>(sites: readonly T[]) {
  const requested = useSearchParams().get('siteId');
  return sites.find((site) => site.id === requested) ?? (!requested && sites.length === 1 ? sites[0] : undefined);
}

export function SettingsSitePicker({ sites, onChange, allowAll = false }: {
  sites: readonly SiteChoice[];
  onChange?: () => void;
  allowAll?: boolean;
}) {
  const selected = useSettingsSite(sites);
  const showAll = allowAll && sites.length > 1;
  return (
    <label className="pulse-label">
      Site
      <select className="pulse-select" value={selected?.id ?? ''} disabled={!sites.length}
        onChange={(event) => {
          const url = new URL(window.location.href);
          if (event.target.value) url.searchParams.set('siteId', event.target.value);
          else url.searchParams.delete('siteId');
          window.history.replaceState(null, '', url);
          onChange?.();
        }}>
        <option value="" disabled={!showAll}>{showAll ? 'All sites' : sites.length ? 'Choose a site' : 'No sites available'}</option>
        {sites.map((site) => (
          <option key={site.id} value={site.id}>
            {site.name === site.domain ? site.domain : `${site.name} · ${site.domain}`}{!site.active && ' (paused)'}
          </option>
        ))}
      </select>
    </label>
  );
}
