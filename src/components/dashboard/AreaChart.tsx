'use client';

import { FadeIn } from '@/components/motion';
import { chartAxis, chartColors, chartTooltip, formatChartDate } from './chart-theme';
import { useId } from 'react';
import {
  Area,
  AreaChart as RechartsAreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface AreaChartDataPoint {
  date: string;
  pageviews: number;
  visitors: number;
}

interface AreaChartProps {
  data: AreaChartDataPoint[];
  height?: number;
  ariaLabel?: string;
  staticRender?: boolean;
}

const defaultFormat = (n: number) => n.toLocaleString();

export function AreaChart({
  data,
  height = 320,
  ariaLabel = 'Visitors and pageviews over time',
  staticRender = false,
}: AreaChartProps) {
  const gradientId = useId().replace(/:/g, '');
  const chart = (
      <div
        className="pulse-chart-container"
        style={{ height }}
        role="img"
        aria-label={ariaLabel}
      >
        <ResponsiveContainer width="100%" height="100%">
          <RechartsAreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`${gradientId}-pageviews`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.blue} stopOpacity={0.2} />
                <stop offset="100%" stopColor={chartColors.blue} stopOpacity={0} />
              </linearGradient>
              <linearGradient id={`${gradientId}-visitors`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.mint} stopOpacity={0.2} />
                <stop offset="100%" stopColor={chartColors.mint} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 5" stroke={chartColors.grid} vertical={false} />
            <XAxis
              dataKey="date"
              {...chartAxis}
              tickFormatter={formatChartDate}
              minTickGap={24}
            />
            <YAxis
              {...chartAxis}
              width="auto"
              tickFormatter={defaultFormat}
            />
            <Tooltip
              {...chartTooltip}
              formatter={(value, name) => [defaultFormat(Number(value ?? 0)), String(name)]}
              labelFormatter={(label) => label}
            />
            <Area
              type="monotone"
              dataKey="pageviews"
              name="Pageviews"
              stroke={chartColors.blue}
              fill={`url(#${gradientId}-pageviews)`}
              dot={data.length === 1}
              isAnimationActive={!staticRender}
              strokeWidth={2.5}
            />
            <Area
              type="monotone"
              dataKey="visitors"
              name="Visitors"
              stroke={chartColors.mint}
              fill={`url(#${gradientId}-visitors)`}
              dot={data.length === 1}
              isAnimationActive={!staticRender}
              strokeWidth={2.5}
            />
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>
  );

  return staticRender ? chart : <FadeIn>{chart}</FadeIn>;
}
