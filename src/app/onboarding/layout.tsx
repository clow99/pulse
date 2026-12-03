import { Providers } from '../providers';
import styles from './onboarding.module.css';

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <div className={styles.canvas}>{children}</div>
    </Providers>
  );
}
