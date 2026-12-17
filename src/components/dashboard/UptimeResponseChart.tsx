'use client';

import { useId } from 'react';
import { useReducedMotion } from 'framer-motion';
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
  individual?: boolean;
}

export function UptimeResponseChart({
  data,
  height = 280,
  ariaLabel = 'Average uptime response time over time',
  staticRender = false,
  individual = false,
}: UptimeResponseChartProps) {
  const reducedMotion = useReducedMotion();
  const gradientId = useId();
  const chart = (
      <div style={{ height }} role="img" aria-label={individual ? 'Recent response times in milliseconds' : ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.pageviews} stopOpacity={0.33} />
                <stop offset="100%" stopColor={chartColors.pageviews} stopOpacity={0} />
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
              width="auto"
              tickFormatter={(v) => `${v}ms`}
            />
            <Tooltip
              {...chartTooltip}
              formatter={(value) => [value == null ? '—' : `${Number(value)} ms`, individual ? 'Response' : 'Avg. response']}
              labelFormatter={(label) => label}
            />
            <Area
              type="monotone"
              dataKey="avgResponseTime"
              stroke={chartColors.pageviews}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              strokeWidth={2.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
  );

  return staticRender || reducedMotion ? chart : <FadeIn>{chart}</FadeIn>;
}
