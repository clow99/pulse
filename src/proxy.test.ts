import { NextRequest } from 'next/server';
import { expect, it, vi } from 'vitest';
import proxy from './proxy';

vi.mock('next-auth/jwt', () => ({ getToken: async () => null }));

it.each(['overview', 'pages', 'events', 'acquisition', 'technology', 'funnels', 'revenue', 'uptime', 'performance', 'insights'])(
  'preserves site and dates on a signed-out visit to %s', async (page) => {
    const route = `/${page}?siteId=demo&from=2026-10-01&to=2026-10-31`;
    const res = await proxy(new NextRequest(`https://example.invalid${route}&_rsc=internal`));
    const redirect = new URL(res.headers.get('location')!);
    expect(redirect.pathname).toBe('/login');
    expect(redirect.searchParams.get('callbackUrl')).toBe(route);
  }
);
