import { describe, expect, it } from 'vitest';
import { projectMonitoringState, type MonitorResult } from './monitoring-state';

const passing: MonitorResult = { enabled: true, checks: [{ isUp: true }], incidents: [] };
const paused = { ...passing, enabled: false, checks: [{ isUp: false }] };

describe('portfolio monitoring state', () => {
  it('distinguishes absent, paused and pending monitoring from passing checks', () => {
    expect(projectMonitoringState([]).label).toBe('Unmonitored');
    expect(projectMonitoringState([{ monitors: [] }]).label).toBe('Unmonitored');
    expect(projectMonitoringState([{ monitors: [paused] }]).label).toBe('Monitoring paused');
    expect(projectMonitoringState([{ monitors: [passing, { ...passing, checks: [] }] }]).label).toBe('Awaiting checks');
    expect(projectMonitoringState([{ monitors: [passing] }, { monitors: [] }]).label).toBe('Partial coverage');
    expect(projectMonitoringState([{ monitors: [passing, paused] }]).label).toBe('Healthy');
  });

  it('prioritizes failed active checks and open incidents', () => {
    const incident = { ...paused, incidents: [{ id: 'open' }] };
    const failing = { ...passing, checks: [{ isUp: false }] };
    for (const monitor of [incident, failing]) {
      expect(projectMonitoringState([{ monitors: [monitor] }, { monitors: [] }]).label).toBe('Needs attention');
    }
  });
});
