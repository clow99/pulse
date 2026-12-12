import { expect, it } from 'vitest';
import { defaultSiteCheck, siteMonitors } from './site-monitors';

it('offers to pause only a site’s own automatic check on an unshared service', () => {
  const site = { id: 'alpha', name: 'Alpha', domain: 'alpha.example', createdAt: new Date(0) };
  const auto = { id: '1', type: 'http' as const, name: 'Alpha HTTP', createdAt: site.createdAt, config: defaultSiteCheck(site) };
  const legacy = { id: '2', type: auto.type, name: auto.name, createdAt: site.createdAt, config: {
    url: auto.config.url, method: 'HEAD', expectedStatusMin: 200, expectedStatusMax: 399,
  } };
  const monitors = [auto, legacy, { ...legacy, id: '3', createdAt: new Date(10000) },
    { ...auto, id: '4', config: { ...auto.config, managedSiteId: 'another' } }];
  const list = (sites: number) => siteMonitors({ ...site, service: { _count: { sites }, monitors } });
  expect(list(1).map((item) => item.managed)).toEqual([true, true, false, false]);
  expect(list(2).every((item) => !item.managed)).toBe(true);
  expect(siteMonitors({ ...site, service: null })).toEqual([]);
});
