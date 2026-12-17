import { describe, expect, it } from 'vitest';
import { importLimit, parseSiteLines, planSites, siteInput } from './site-import';

describe('site import', () => {
  it('allows a bare domain or homepage and preserves distinct subdomains', () => {
    const { entries, error } = parseSiteLines('https://Store.EXAMPLE.org/, Store, CA\r\n\nexample.org\nwww.example.org\nwww.sample.net');
    expect(error).toBe('');
    expect(planSites(entries, [{ domain: 'SAMPLE.net' }])).toEqual({
      additions: [{ domain: 'store.example.org', name: 'Store, CA' }, { domain: 'example.org', name: 'example.org' }],
      skipped: ['www.example.org', 'www.sample.net'],
    });
  });

  it.each(['a.com/path', 'a.com?session=1', 'user@a.com', 'localhost', '-a.com', 'a-.com', '127.0.0.1', 'example.org:8080'])(
    'rejects the whole list at the first bad domain %s', (domain) => {
      const result = parseSiteLines(`example.org\n${domain}`);
      expect(result.entries).toEqual([]);
      expect(result.error).toContain('Line 2');
    },
  );

  it('does not accept a blank name or an oversized batch', () => {
    expect(siteInput.safeParse({ name: '  ', domain: 'example.com' }).success).toBe(false);
    const rows = Array.from({ length: importLimit + 1 }, (_, i) => `test${i}.example`);
    expect(parseSiteLines(rows.join('\n')).error).toContain(String(importLimit));
  });
});
