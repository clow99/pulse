import { beforeEach, expect, it, vi } from 'vitest';
import { PRODUCT_REPORTS } from './report-catalog';
import { getReportBundle } from './report-bundle';

const load = vi.hoisted(() => vi.fn());
vi.mock('./reports', () => ({ getReportData: load }));
const range = { fromDate: new Date('2026-12-01Z'), toDate: new Date('2026-12-15Z') };

beforeEach(() => { load.mockReset(); });

it('limits simultaneous reports in the full bundle and preserves order, scope and filters', async () => {
  let active = 0;
  let peak = 0;
  const options = { search: '/docs' };
  load.mockImplementation(async (name) => {
    active++;
    peak = Math.max(peak, active);
    await Promise.resolve();
    active--;
    return { name };
  });
  const result = await getReportBundle(PRODUCT_REPORTS, 'site', range, options);
  expect(peak).toBe(2);
  expect(Object.keys(result)).toEqual(PRODUCT_REPORTS);
  for (const kind of PRODUCT_REPORTS) {
    expect(load).toHaveBeenCalledWith(kind, 'site', range, options);
    expect(result[kind]).toEqual({ name: kind });
  }
});

it('stops on failure without starting more reports or returning a partial export', async () => {
  load.mockRejectedValueOnce(new Error('report failed'));
  await expect(getReportBundle(PRODUCT_REPORTS, 'site', range)).rejects.toThrow('report failed');
  expect(load).toHaveBeenCalledTimes(2);
});
