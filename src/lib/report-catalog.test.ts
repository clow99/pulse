import { expect, it } from 'vitest';
import { parseReportList, reportSelection } from './report-catalog';

it('requires an explicit, non-empty selection for sharing and scheduling', () => {
  for (const invalid of [undefined, [], ['bad'], ['overview', 'unknown'], ['']]) {
    expect(reportSelection.safeParse(invalid).success).toBe(false);
  }
  expect(reportSelection.parse(['uptime-summary', 'uptime_summary'])).toEqual(['uptime_summary']);
  expect(reportSelection.parse(['uptime'])).toEqual(['uptime']);
  expect(parseReportList('')).toEqual([]);
  expect(parseReportList('invalid')).toEqual([]);
});
