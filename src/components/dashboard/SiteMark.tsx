import styles from './SiteMark.module.css';

// Local initials keep the dashboard independent of third-party favicon services.
export function SiteMark({ name, domain }: { name: string; domain?: string }) {
  const key = domain || name;
  const hue = Array.from(key).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 0);
  const words = name.trim().split(/[\s._-]+|(?<=[a-z])(?=[A-Z])/).filter(Boolean);
  const initials = words.length > 1 ? words[0][0] + words[1][0] : Array.from(name)[0];
  return (
    <span className={styles.mark} aria-hidden="true" style={{ color: `hsl(${hue} 72% 78%)` }}>
      {initials?.toUpperCase()}
    </span>
  );
}
