import { expect, it } from 'vitest';
import { matchingProjects, summarizeProject } from './portfolio-data';

const main = { id: 'one', domain: 'a.example', name: 'Homepage', active: true, _count: { pageviews: 8 } };
const other = { id: 'two', domain: 'b.example', name: 'Documentation', active: true, _count: { pageviews: 12 } };
const check = { isUp: true, responseTime: 0, statusCode: 204, checkedAt: new Date(100) };
const monitor = { checks: [check], enabled: true, incidents: [] };
function project(sites: typeof main[], monitors = [monitor]) {
  return summarizeProject({ id: 'test', name: 'Test', deployments: [], environments: [{ services: [{ sites, monitors }] }] });
}

it('exposes quick links only for an unambiguous active site', () => {
  expect(project([main, other])).toMatchObject({ siteId: null, views: 20 });
  expect(project([main, { ...other, active: false }]).siteId).toBe('one');
  expect(project([{ ...main, active: false }]).siteId).toBeNull();
  expect(project([]).siteId).toBeNull();
});

it('merges the last 24 enabled checks newest first without inventing latency', () => {
  const earlier = Array.from({ length: 24 }, (_, i) => ({ ...check, checkedAt: new Date(i), isUp: false }));
  const row = project([main], [
    { ...monitor, checks: earlier.reverse() }, monitor,
    { ...monitor, enabled: false, checks: [{ ...check, checkedAt: new Date(200) }] },
  ]);
  expect(row.checks).toHaveLength(24);
  expect(row.checks[0]).toEqual({ isUp: true, responseTime: 0 });
  expect(row.lastChecked).toBe(100);
  expect(row.responseTime).toBe(0);
  expect(row.health.tone).toBe('alert');
  expect(project([main], []).responseTime).toBeNull();
});

it('searches every site, including secondary domains, and surfaces failing projects first', () => {
  const rows = [
    project([main, other]),
    { ...project([main], [{ ...monitor, checks: [{ ...check, isUp: false }] }]), name: 'Zebra' },
  ];
  expect(matchingProjects(rows, '', 'all')[0].name).toBe('Zebra');
  expect(matchingProjects(rows, ' Documentation ', 'all')).toEqual([rows[0]]);
  expect(matchingProjects(rows, 'B.EXAMPLE', 'healthy')).toEqual([rows[0]]);
  expect(matchingProjects(rows, 'a.example', 'alert')).toEqual([rows[1]]);
});
