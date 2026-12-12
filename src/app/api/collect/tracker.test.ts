import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, expect, it, vi } from 'vitest';
import { POST } from './route';

const db = vi.hoisted(() => ({
  site: { findUnique: vi.fn() },
  pageview: { create: vi.fn() },
  webVital: { create: vi.fn() },
  event: { create: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: db }));

const script = readFileSync('public/t.js', 'utf8');
const site = { id: 'test', domain: 'store.example', active: true, collectWebVitals: true };
const request = (body: string) => POST(new Request('https://pulse.example/api/collect', { method: 'POST', body }));

function runTracker(doNotTrack = false, offline = false) {
  const pending: Promise<Response>[] = [];
  const handlers: Record<string, () => void> = {};
  const location = { href: 'https://store.example/', pathname: '/', search: '' };
  const history = { pushState() {}, replaceState() {} };
  const window = {
    location,
    addEventListener: (name: string, callback: () => void) => { handlers[name] = callback; },
    pulse: vi.fn<(type: string, name: string) => void>(),
    fetch: vi.fn((url: string, options: RequestInit) => {
      if (offline) return Promise.reject(new Error('Offline'));
      const result = request(String(options.body));
      pending.push(result);
      return result;
    }),
  };
  const document = {
    currentScript: {
      src: 'https://pulse.example/t.js',
      getAttribute: (key: string) => new Map([['data-token', 'test'], ['data-web-vitals', 'true']]).get(key) ?? null,
    },
    visibilityState: 'hidden',
    addEventListener: window.addEventListener,
  };
  runInNewContext(script, {
    window, document, history, navigator: { doNotTrack: doNotTrack ? '1' : '0' },
    performance: { getEntriesByType: () => [{ responseStart: 120.5 }] },
    PerformanceObserver: class { observe() {} }, URLSearchParams,
    setTimeout: (fn: () => void) => fn(),
  });
  return { window, pending, handlers, location, history };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.site.findUnique.mockResolvedValue(site);
});

it('delivers real tracker payloads, one SPA navigation and zero CLS once across exit events', async () => {
  const { window, handlers, pending, location, history } = runTracker();
  window.pulse('event', 'signup');
  location.pathname = '/thanks';
  location.href += 'thanks';
  history.pushState();
  history.replaceState();
  handlers.visibilitychange();
  handlers.pagehide();
  expect((await Promise.all(pending)).every((r) => r.status === 202)).toBe(true);
  expect(window.fetch).toHaveBeenCalledWith('https://pulse.example/api/collect',
    expect.objectContaining({ credentials: 'omit', keepalive: true, method: 'POST' }));
  expect(db.pageview.create).toHaveBeenCalledTimes(2);
  expect(db.event.create).toHaveBeenCalledOnce();
  expect(db.webVital.create.mock.calls.map(([{ data }]) => [data.name, data.value, data.rating]))
    .toEqual([['TTFB', 121, 'good'], ['CLS', 0, 'good']]);
});

it('respects Do Not Track and absorbs transport failure without a second delivery', () => {
  expect(runTracker(true).window.fetch).not.toHaveBeenCalled();
  expect(runTracker(false, true).window.fetch).toHaveBeenCalledTimes(2);
});

it('rejects malformed metrics but acknowledges disabled collection without writing', async () => {
  const base = { token: 'test', type: 'web_vital', url: 'https://store.example/' };
  expect((await request(JSON.stringify(base))).status).toBe(400);
  expect((await request(JSON.stringify({ ...base, name: 'CLS' }))).status).toBe(400);
  db.site.findUnique.mockResolvedValueOnce({ ...site, collectWebVitals: false });
  expect((await request(JSON.stringify(base))).status).toBe(202);
  expect(db.webVital.create).not.toHaveBeenCalled();
});
