'use client';

import { useState } from 'react';
import type { UptimeTimeseriesPoint } from '@/types';
import styles from './UptimeTimeline.module.css';

export function UptimeTimeline({ data, individual = false }: { data: UptimeTimeseriesPoint[]; individual?: boolean }) {
  const [index, setIndex] = useState<number | null>(null);
  if (!data.length) return null;
  const selected = Math.min(index ?? data.length - 1, data.length - 1);
  const point = data[selected];
  const time = /^\d{4}-/.test(point.date) ? ' UTC' : '';
  const result = individual ? (point.uptimePercentage === 100 ? 'Passed' : 'Failed') : `${point.uptimePercentage}% uptime`;
  const label = `${point.date}${time} · ${result}${point.avgResponseTime !== null ? ` · ${point.avgResponseTime} ms` : ''}`;

  return (
    <section className={styles.panel} aria-label="Availability history">
      <header>
        <h2>{individual ? 'Recent availability' : 'Availability history'}</h2>
        <span>{label}</span>
      </header>
      <div className={styles.track}>
        {data.map((item, i) => (
          <span key={i} data-selected={i === selected} data-state={item.uptimePercentage === 100 ? 'up' : item.uptimePercentage === 0 ? 'down' : 'partial'} />
        ))}
        {data.length > 1 && <input type="range" min={0} max={data.length - 1} value={selected}
          aria-label="Inspect availability history" aria-valuetext={label}
          onChange={(event) => setIndex(Number(event.target.value))}
          onPointerMove={(event) => {
            if (event.pointerType !== 'mouse') return;
            const { left, width } = event.currentTarget.getBoundingClientRect();
            setIndex(Math.max(0, Math.min(data.length - 1, Math.floor((event.clientX - left) / width * data.length))));
          }}
          onPointerLeave={(event) => { if (!event.currentTarget.matches(':focus-visible')) setIndex(null); }}
          onBlur={() => setIndex(null)}
        />}
      </div>
      <footer>
        <span>{data[0].date}</span>
        <span className={styles.legend}>
          <span data-state="up">{individual ? 'Passed' : 'All passed'}</span>
          {!individual && <span data-state="partial">Partial</span>}
          <span data-state="down">{individual ? 'Failed' : 'All failed'}</span>
        </span>
        <span>{data[data.length - 1].date}</span>
      </footer>
    </section>
  );
}
