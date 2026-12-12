type Rule = { id: string; consecutiveFailures: number; recoveryChecks: number };
type PriorCheck = { isUp: boolean; metadata: unknown };

// Each monitor has its own history, even if a site rule covers several monitors.
// Carry forward only rules that have fired and are still awaiting recovery.
export function nextAlertState(
  rules: Rule[], previous: PriorCheck[], isUp: boolean, incidentOpen: boolean,
) {
  let streak = 1;
  for (const check of previous) {
    if (check.isUp !== isUp) break;
    streak++;
  }
  const metadata = previous[0]?.metadata as { activeAlertRules?: unknown } | undefined;
  const saved = metadata?.activeAlertRules;
  // Older checks predate per-rule state and notified all rules on incident open.
  const prior = new Set(incidentOpen
    ? Array.isArray(saved) ? saved : rules.map((rule) => rule.id)
    : []);
  const active: string[] = [];
  const changed: string[] = [];
  for (const rule of rules) {
    const wasActive = prior.has(rule.id);
    const nowActive = isUp
      ? wasActive && streak < rule.recoveryChecks
      : wasActive || streak >= rule.consecutiveFailures;
    if (nowActive) active.push(rule.id);
    if (wasActive !== nowActive) changed.push(rule.id);
  }
  const open = rules.length
    ? active.length > 0 || (incidentOpen && !isUp)
    : !isUp && (incidentOpen || streak >= 2);
  return { active, changed, open };
}
