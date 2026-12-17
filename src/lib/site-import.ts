import { z } from 'zod';
import { normalizeHostname } from './tracking';
import { createSiteSchema } from './validation';

export const importLimit = 25;
export const siteInput = createSiteSchema.extend({
  name: createSiteSchema.shape.name.trim().min(1, 'Enter a site name.'),
  domain: z.string().trim()
    .transform((value) => value.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, ''))
    .pipe(createSiteSchema.shape.domain)
    .refine((value) => value.split('.').every((part) => part.length <= 63 && !part.startsWith('-') && !part.endsWith('-')),
      'Enter a valid hostname without a path.'),
});
export type SiteInput = z.infer<typeof siteInput>;

export function parseSiteLines(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const entries: SiteInput[] = [];
  if (lines.length > importLimit) return { entries, error: `Add up to ${importLimit} sites at once.` };
  for (const [index, line] of lines.entries()) {
    const [domain, ...rest] = line.split(',');
    const label = rest.join(',').trim() || domain.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
    const result = siteInput.safeParse({ name: label, domain });
    if (!result.success) return { entries: [], error: `Line ${index + 1} · ${result.error.issues[0].message}` };
    entries.push(result.data);
  }
  return { entries, error: '' };
}

export function planSites(entries: SiteInput[], existing: { domain: string }[]) {
  const seen = new Set(existing.map((site) => normalizeHostname(site.domain)));
  const additions: SiteInput[] = [];
  const skipped: string[] = [];
  for (const site of entries) {
    const key = normalizeHostname(site.domain);
    if (seen.has(key)) skipped.push(site.domain);
    else {
      seen.add(key);
      additions.push(site);
    }
  }
  return { additions, skipped };
}
