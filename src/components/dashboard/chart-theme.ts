export const chartColors = {
  blue: '#85cfff',
  mint: '#6ad8bc',
  grid: '#2c4051',
  label: '#a9bdcd',
};

export const chartAxis = {
  tick: { fill: chartColors.label, fontSize: 11 },
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
};

export const chartTooltip = {
  contentStyle: {
    backgroundColor: '#132332',
    border: '1px solid #3c5468',
    borderRadius: 8,
    color: '#eff7ff',
    fontSize: 13,
  },
  itemStyle: { color: '#d6e5f1' },
};

const dayLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function formatChartDate(value: string) {
  const [date, hour] = value.split(' ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return value;
  if (hour) return hour;
  return dayLabel.format(new Date(`${date}T00:00:00Z`));
}
