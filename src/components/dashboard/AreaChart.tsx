'use client';

import { useReducedMotion } from 'framer-motion';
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
  hiddenSeries?: 'pageviews' | 'visitors' | null;
}

const defaultFormat = (n: number) => n.toLocaleString();

export function AreaChart({
  data,
  height = 320,
  ariaLabel = 'Visitors and pageviews over time',
  staticRender = false,
  hiddenSeries,
}: AreaChartProps) {
  const reducedMotion = useReducedMotion();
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
                <stop offset="0%" stopColor={chartColors.pageviews} stopOpacity={0.33} />
                <stop offset="100%" stopColor={chartColors.pageviews} stopOpacity={0} />
              </linearGradient>
              <linearGradient id={`${gradientId}-visitors`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.visitors} stopOpacity={0.07} />
                <stop offset="100%" stopColor={chartColors.visitors} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={chartColors.grid} vertical={false} />
            <XAxis
              dataKey="date"
              {...chartAxis}
              tickFormatter={formatChartDate}
              interval="preserveStartEnd"
              minTickGap={34}
            />
            <YAxis
              {...chartAxis}
              allowDecimals={false}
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
              hide={hiddenSeries === 'pageviews'}
              name="Pageviews"
              stroke={chartColors.pageviews}
              fill={`url(#${gradientId}-pageviews)`}
              dot={data.length === 1}
              isAnimationActive={!staticRender && !reducedMotion}
              strokeWidth={2.5}
            />
            <Area
              type="monotone"
              dataKey="visitors"
              hide={hiddenSeries === 'visitors'}
              name="Visitors"
              stroke={chartColors.visitors}
              fill={`url(#${gradientId}-visitors)`}
              dot={data.length <= 31 ? { r: 2.25, fill: chartColors.visitors, strokeWidth: 0 } : false}
              isAnimationActive={!staticRender && !reducedMotion}
              strokeWidth={2}
            />
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>
  );

  return staticRender || reducedMotion ? chart : <FadeIn>{chart}</FadeIn>;
}
