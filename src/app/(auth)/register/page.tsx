import Link from 'next/link';
import RegistrationForm from './RegistrationForm';
import { publicRegistrationEnabled } from '@/lib/registration';
import styles from '../account.module.css';

export const dynamic = 'force-dynamic';

export default function RegisterPage() {
  if (publicRegistrationEnabled()) return <RegistrationForm />;
  return (
    <>
      <h1>Private preview</h1>
      <p className={styles.description}>Public registration is closed. If you already have an invited account, sign in to open your workspace.</p>
      <Link className={styles.primaryLink} href="/login">Sign in</Link>
      <p className={styles.footer}><Link href="/demo">Read about preview access</Link></p>
    </>
  );
}
