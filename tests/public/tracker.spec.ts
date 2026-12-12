import { expect, test } from '@playwright/test';
import { once } from 'node:events';
import { createServer, type Server } from 'node:http';

async function listen(server: Server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback port');
  return `http://127.0.0.1:${address.port}`;
}

test('cross-origin tracker delivers navigation, events and Web Vitals through page exit', async ({ page, baseURL }) => {
  // Use real HTTP origins so Chromium enforces CORS. Request interception can hide preflight failures.
  const received: { type: string; url: string; name?: string; value?: number }[] = [];
  const methods: string[] = [];
  const collector = createServer((req, res) => {
    methods.push(req.method ?? '');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method !== 'POST') return res.writeHead(204).end();
    let body = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      received.push(JSON.parse(body));
      res.writeHead(202).end();
    });
  });
  const website = createServer();
  try {
    const endpoint = await listen(collector);
    website.on('request', (_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html>
        <main>Test store</main>
        <script src="${baseURL}/t.js" data-token="fixture" data-endpoint="${endpoint}/api/collect" data-web-vitals="true"></script>
        <script>
          window.pulse('event', 'signup');
          history.pushState({}, '', '/thanks');
          history.replaceState({}, '', '/thanks');
        </script>`);
    });
    const origin = await listen(website);
    await page.goto(origin);
    const views = () => received.filter(item => item.type === 'pageview').map(item => item.url).sort();
    await expect.poll(views).toEqual([origin + '/', origin + '/thanks']);
    await page.goto('about:blank');
    await expect.poll(() => received.filter(item => item.name === 'CLS')).toHaveLength(1);
    expect(views()).toEqual([origin + '/', origin + '/thanks']);
    expect(received.filter(item => item.type === 'event').map(item => item.name)).toEqual(['signup']);
    expect(received).toContainEqual(expect.objectContaining({ type: 'web_vital', name: 'TTFB', value: expect.any(Number) }));
    expect(received).toContainEqual(expect.objectContaining({ type: 'web_vital', name: 'CLS', value: 0 }));
    expect(methods).not.toContain('OPTIONS');
  } finally {
    for (const server of [website, collector]) {
      server.close();
      server.closeAllConnections();
    }
  }
});
