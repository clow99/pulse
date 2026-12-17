import type { MonitorCheck } from '@/lib/monitor-history';
import styles from './workspace.module.css';

type Sample = Pick<MonitorCheck, 'isUp' | 'responseTime'>;

export function CheckStrip({ checks }: { checks: Sample[] }) {
  if (!checks.length) return null;
  const passing = checks.filter((check) => check.isUp).length;
  const peak = Math.max(0, ...checks.map((check) => check.isUp ? check.responseTime ?? 0 : 0));
  const label = `${passing} of the last ${checks.length} checks passed. Most recent on the right.`
    + (peak ? ` Heights show response times up to ${peak} ms.` : '');
  return (
    <span className={styles.strip} role="img" aria-label={label} title={label}>
      {Array.from({ length: 24 }, (_, index) => {
        const check = checks[23 - index];
        const height = peak && check?.isUp && check.responseTime !== null
          ? `${Math.max(15, 100 * check.responseTime / peak)}%` : undefined;
        return <span key={index} style={{ height }} data-result={!check ? 'empty' : check.isUp ? 'up' : 'down'} />;
      })}
    </span>
  );
}
