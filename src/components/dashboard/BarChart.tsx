export interface BarChartDataPoint {
  name: string;
  value: number;
  percentage: number;
}

interface BarChartProps {
  data: BarChartDataPoint[];
  height?: number;
  color?: string;
}

export function BarChart({ data, height, color }: BarChartProps) {
  return (
    <ol className="pulse-rank-bars" style={{ height }}>
      {data.map((point, index) => (
        <li key={`${point.name}-${index}`}>
          <div>
            <span>{point.name}</span>
            <strong>{point.value.toLocaleString()} <small>({point.percentage.toFixed(1)}%)</small></strong>
          </div>
          <div className="pulse-rank-track" aria-hidden="true">
            <i style={{ width: `${Math.max(0, Math.min(100, point.percentage))}%`, backgroundColor: color }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
