export interface MonitorResult {
  enabled: boolean;
  overdue?: boolean;
  checks: readonly { isUp: boolean }[];
  incidents: readonly { id: string }[];
}

export function projectMonitoringState(services: readonly { monitors: readonly MonitorResult[] }[]) {
  const monitors = services.flatMap((service) => service.monitors);
  const enabled = monitors.filter((monitor) => monitor.enabled);
  if (monitors.some((monitor) => monitor.incidents.length) || enabled.some((monitor) => monitor.checks[0]?.isUp === false)) {
    return { label: 'Needs attention', tone: 'alert' } as const;
  }
  if (!enabled.length) {
    return { label: monitors.length ? 'Monitoring paused' : 'Unmonitored', tone: 'neutral' } as const;
  }
  if (enabled.some((monitor) => monitor.overdue)) {
    return { label: 'Checks overdue', tone: 'pending' } as const;
  }
  if (enabled.some((monitor) => !monitor.checks.length)) {
    return { label: 'Awaiting checks', tone: 'pending' } as const;
  }
  if (services.some((service) => !service.monitors.some((monitor) => monitor.enabled))) {
    return { label: 'Partial coverage', tone: 'pending' } as const;
  }
  return { label: 'Healthy', tone: 'healthy' } as const;
}
