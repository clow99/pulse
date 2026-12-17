import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const auth = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({
  orgMembership: { findFirst: vi.fn(), findMany: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
  project: { create: vi.fn(), findUnique: vi.fn() },
  environment: { create: vi.fn() },
  service: { create: vi.fn() },
  site: { findMany: vi.fn(), create: vi.fn() },
  monitor: { create: vi.fn() },
  pageview: { groupBy: vi.fn() },
}));
vi.mock('@/lib/auth', () => ({ auth }));
vi.mock('@/lib/prisma', () => ({ prisma: db }));
vi.mock('@/lib/tokens', () => ({ generateSiteToken: () => 'test-only' }));

const endpoint = 'https://pulse.example/api/sites';
const input = { name: 'Docs', domain: 'docs.example' };
function submit(body: object) {
  return POST(new Request(endpoint, { method: 'POST', body: JSON.stringify({ orgId: 'org', ...body }) }));
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.mockResolvedValue({ user: { id: 'member' } });
  db.orgMembership.findFirst.mockResolvedValue({ id: 'membership' });
  db.$transaction.mockImplementation((run) => run(db));
  db.site.findMany.mockResolvedValue([]);
  db.project.create.mockResolvedValue({ id: 'project' });
  db.environment.create.mockResolvedValue({ id: 'environment' });
  db.service.create.mockResolvedValue({ id: 'service' });
  db.site.create.mockImplementation(({ data }) => ({ id: 'new', ...data }));
});

describe('site creation', () => {
  it('requires an owner or admin in the exact workspace before starting an import', async () => {
    auth.mockResolvedValueOnce(null);
    expect((await submit({ sites: [input] })).status).toBe(401);
    db.orgMembership.findFirst.mockResolvedValueOnce(null);
    expect((await submit({ sites: [input] })).status).toBe(403);
    expect(db.orgMembership.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'member', orgId: 'org', role: { in: ['owner', 'admin'] } },
    }));
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('validates all sites before writing anything', async () => {
    for (const sites of [[], [input, { name: 'Invalid', domain: 'docs.example/path' }], Array(26).fill(input)]) {
      expect((await submit({ sites })).status).toBe(400);
    }
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('creates only distinct new domains under a workspace lock with an automatic check', async () => {
    db.site.findMany.mockResolvedValueOnce([{ domain: 'store.example' }]);
    db.project.findUnique.mockResolvedValueOnce({ id: 'same-name' });
    const response = await submit({ sites: [
      { ...input, domain: 'https://DOCS.example/' },
      { ...input, domain: 'www.docs.example' },
      { name: 'Store', domain: 'store.example' },
    ] });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      created: [{ id: 'new', ...input }], skipped: ['www.docs.example', 'store.example'],
    });
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.$queryRaw.mock.calls[0][0].join('')).toMatch(/Organization.*FOR UPDATE/);
    expect(db.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(db.site.findMany.mock.invocationCallOrder[0]);
    expect(db.site.findMany).toHaveBeenCalledWith({ where: { orgId: 'org' }, select: { domain: true } });
    expect(db.project.create.mock.calls[0][0].data.slug).toMatch(/^docs-[0-9a-f]{8}$/);
    expect(db.environment.create.mock.calls[0][0].data).toMatchObject({ projectId: 'project', kind: 'production' });
    expect(db.service.create.mock.calls[0][0].data).toMatchObject({ environmentId: 'environment', kind: 'web' });
    expect(db.monitor.create).toHaveBeenCalledOnce();
    expect(db.monitor.create.mock.calls[0][0].data).toMatchObject({
      serviceId: 'service', type: 'http', nextRunAt: expect.any(Date),
      config: { managedSiteId: 'new', url: 'https://docs.example', method: 'HEAD', expectedStatusMin: 200, expectedStatusMax: 399 },
    });
  });

  it('keeps the single-site response and reports duplicate imports without new projects', async () => {
    const created = await submit(input);
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ id: 'new', ...input });
    db.site.findMany.mockResolvedValue([input]);
    expect((await submit(input)).status).toBe(409);
    const repeated = await submit({ sites: [input] });
    expect(repeated.status).toBe(200);
    expect(await repeated.json()).toEqual({ created: [], skipped: [input.domain] });
    expect(db.project.create).toHaveBeenCalledOnce();
  });
});

it('keeps tracking setup data out of viewer site lists across memberships', async () => {
  db.orgMembership.findMany.mockResolvedValue([{ orgId: 'read', role: 'viewer' }, { orgId: 'write', role: 'admin' }]);
  db.site.findMany.mockResolvedValue(['read', 'write'].map((orgId) => ({
    ...input, orgId, id: orgId, token: 'test-only', service: null, createdAt: new Date(),
  })));
  db.pageview.groupBy.mockResolvedValue([]);
  const records = await (await GET(new Request(endpoint))).json();
  expect(records[0]).not.toHaveProperty('token');
  expect(records[1]).toHaveProperty('token');
});
