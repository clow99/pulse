import { describe, expect, it } from 'vitest';
import { nextAlertState } from './uptime-alerts';

const slow = { id: 'slow', consecutiveFailures: 4, recoveryChecks: 3 };
const fast = { id: 'fast', consecutiveFailures: 2, recoveryChecks: 1 };

function simulate(sequence: string, rules = [slow]) {
  let open = false;
  const recent: { isUp: boolean; metadata: { activeAlertRules: string[] } }[] = [];
  return Array.from(sequence, (code) => {
    const isUp = code === '+';
    const change = nextAlertState(rules, recent, isUp, open);
    open = change.open;
    recent.unshift({ isUp, metadata: { activeAlertRules: change.active } });
    return change;
  });
}

describe('alert threshold transitions', () => {
  it('waits for four failures and restarts recovery after an interruption', () => {
    const result = simulate('----++-+++');
    expect(result.map((step) => step.open)).toEqual([false, false, false, true, true, true, true, true, true, false]);
    expect(result.flatMap((step) => step.changed)).toEqual(['slow', 'slow']);
  });

  it('notifies each channel only on its own transitions', () => {
    const result = simulate('-----+++', [fast, slow]);
    expect(result.map((step) => step.changed)).toEqual([[], ['fast'], [], ['slow'], [], ['fast'], [], ['slow']]);
    expect(result[5].open).toBe(true);
    expect(result[7].open).toBe(false);
    expect(simulate('--+', [fast, slow]).flatMap((step) => step.changed)).toEqual(['fast', 'fast']);
  });

  it('uses two failures and one recovery when no rules exist', () => {
    expect(simulate('--+', []).map((step) => step.open)).toEqual([false, true, false]);
  });
});
