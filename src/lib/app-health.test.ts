import { beforeEach, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { agentContextToAuthInfo, DEFAULT_AGENT_SCOPES, type AgentAuthContext } from './agent-auth';
import { registerPulseMcpTools } from './mcp-tools';

const db = vi.hoisted(() => ({
  site: { findMany: vi.fn(), findFirst: vi.fn() },
  agentAuditLog: { create: vi.fn() },
  $queryRaw: vi.fn(),
}));
vi.mock('./prisma', () => ({ prisma: db }));

const context: AgentAuthContext = {
  tokenId: 'fixture', orgId: 'org', projectId: 'project', siteId: 'one', role: 'viewer',
  scopes: ['diagnostics:read'],
};
type Tool = (args: object, extra: object) => Promise<{ content: Array<{ text: string }> }>;
const tools = new Map<string, Tool>();
registerPulseMcpTools({ registerTool(name: string, _schema: object, handler: Tool) {
  tools.set(name, handler);
} } as unknown as McpServer);
async function call(name: string, args = {}, auth = context) {
  const response = await tools.get(name)!(args, { authInfo: agentContextToAuthInfo(auth, 'test-only') });
  return JSON.parse(response.content[0].text);
}

beforeEach(() => vi.resetAllMocks());

it('requires explicit diagnostics permission and audits denials before reading sites', async () => {
  expect(DEFAULT_AGENT_SCOPES).not.toContain('diagnostics:read');
  const limited = { ...context, scopes: DEFAULT_AGENT_SCOPES };
  await expect(call('list_sites', {}, limited)).rejects.toThrow(/scope/);
  await expect(call('get_app_health', { siteId: 'one', hours: 1 }, limited)).rejects.toThrow(/scope/);
  expect(db.site.findMany).not.toHaveBeenCalled();
  expect(db.site.findFirst).not.toHaveBeenCalled();
  expect(db.agentAuditLog.create).toHaveBeenCalledTimes(2);
});

it('lists only permitted sites and last timestamps, with no collection credentials', async () => {
  const timestamp = new Date('2026-11-10T00:00:00Z');
  db.site.findMany.mockResolvedValue([{
    id: 'one', domain: 'store.example', active: true, collectWebVitals: true,
    pageviews: [{ timestamp }], events: [], webVitals: [], token: 'fixture-omitted',
  }]);
  const data = await call('list_sites');
  expect(db.site.findMany.mock.calls[0][0].where).toEqual({
    id: 'one', orgId: 'org', service: { environment: { projectId: 'project' } },
  });
  expect(data.sites).toEqual([{
    siteId: 'one', domain: 'store.example', active: true, collectWebVitals: true,
    lastPageviewAt: timestamp.toISOString(), lastEventAt: null, lastWebVitalAt: null,
  }]);
});

it('does not run reports outside the site or project boundary', async () => {
  await expect(call('get_app_health', { siteId: 'two', hours: 1 })).rejects.toThrow(/not allowed/);
  expect(db.site.findFirst).not.toHaveBeenCalled();
  db.site.findFirst.mockResolvedValue(null);
  await expect(call('get_app_health', { siteId: 'two', hours: 1 }, { ...context, siteId: null })).rejects.toThrow(/not allowed/);
  expect(db.site.findFirst.mock.calls[0][0].where).toEqual({
    id: 'two', orgId: 'org', service: { environment: { projectId: 'project' } },
  });
  expect(db.$queryRaw).not.toHaveBeenCalled();
});

it('compares adjacent windows without double-counting visits across error groups', async () => {
  db.site.findFirst.mockResolvedValue({ orgId: 'org' });
  db.$queryRaw.mockResolvedValueOnce([{ recent: true, visits: 3, pageviews: 6 }])
    .mockResolvedValueOnce([
      { recent: true, kind: 'error', label: null, count: 4, visits: 2 },
      { recent: true, kind: 'error', label: 'type_error', count: 3, visits: 2 },
      { recent: true, kind: 'error', label: 'job_submit', count: 1, visits: 1 },
      { recent: true, kind: 'action', label: 'job_completed', timed: 1, p75Ms: 240 },
    ]).mockResolvedValueOnce([{ recent: false, name: 'CLS', samples: 1, p75: 0, poor: 0 }]);
  const { current, previous } = await call('get_app_health', { siteId: 'one', hours: 12 });
  expect(current.errors).toMatchObject({ count: 4, visits: 2 });
  expect(current.actions.top[0]).toMatchObject({ timed: 1, p75Ms: 240 });
  expect(current.from).toBe(previous.until);
  expect(Date.parse(current.until) - Date.parse(current.from)).toBe(12 * 3600000);
  expect(previous.vitals[0]).toMatchObject({ name: 'CLS', unit: 'score', p75: 0 });
  expect(db.$queryRaw).toHaveBeenCalledTimes(3);
  expect(db.agentAuditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({
    outcome: 'success', toolName: 'get_app_health', siteId: 'one', metadata: { hours: 12 },
  }) });
});
