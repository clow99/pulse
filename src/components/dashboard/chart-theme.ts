export const chartColors = {
  pageviews: 'var(--pulse-pageviews)',
  visitors: 'var(--pulse-visitors)',
  grid: 'var(--pulse-border)',
  label: 'var(--pulse-text-muted)',
};

export const chartAxis = {
  tick: { fill: chartColors.label, fontSize: 11 },
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
};

export const chartTooltip = {
  contentStyle: {
    backgroundColor: 'var(--pulse-bg-raised)',
    border: '1px solid var(--pulse-border-strong)',
    borderRadius: 8,
    color: 'var(--pulse-text-primary)',
    fontSize: 13,
  },
  itemStyle: { color: 'var(--pulse-text-body)' },
};

const dayLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function formatChartDate(value: string) {
  const [date, hour] = value.split(' ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return value;
  if (hour) return hour;
  return dayLabel.format(new Date(`${date}T00:00:00Z`));
}
