'use client';

import { useId } from 'react';
import { FadeIn } from '@/components/motion';
import { chartAxis, chartColors, chartTooltip, formatChartDate } from './chart-theme';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { UptimeTimeseriesPoint } from '@/types';

interface UptimeResponseChartProps {
  data: UptimeTimeseriesPoint[];
  height?: number;
  ariaLabel?: string;
  staticRender?: boolean;
}

export function UptimeResponseChart({
  data,
  height = 280,
  ariaLabel = 'Average uptime response time over time',
  staticRender = false,
}: UptimeResponseChartProps) {
  const gradientId = useId();
  const chart = (
      <div style={{ height }} role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.blue} stopOpacity={0.2} />
                <stop offset="100%" stopColor={chartColors.blue} stopOpacity={0} />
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
              tickFormatter={(v) => `${v}ms`}
            />
            <Tooltip
              {...chartTooltip}
              formatter={(value) => [value == null ? '—' : `${Number(value)}ms`, 'Avg Response']}
              labelFormatter={(label) => label}
            />
            <Area
              type="monotone"
              dataKey="avgResponseTime"
              stroke={chartColors.blue}
              fill={`url(#${gradientId})`}
              isAnimationActive={!staticRender}
              strokeWidth={2.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
  );

  return staticRender ? chart : <FadeIn>{chart}</FadeIn>;
}
