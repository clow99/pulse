'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { AccountField, AccountForm } from '../AccountForm';
import styles from '../account.module.css';
import { loginSchema } from '@/lib/validation';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/portfolio';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: { email?: string; password?: string } = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0] as keyof typeof errors;
        if (path && !errors[path]) {
          errors[path] = issue.message;
        }
      });
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      const result = await signIn('credentials', {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });
      if (!result || result.error) {
        setError(result?.error === 'CredentialsSignin' ? 'Invalid email or password.' : 'Sign-in failed. Please try again.');
        return;
      }
      const destination = new URL(callbackUrl, window.location.origin);
      router.push(destination.origin === window.location.origin ? destination.href : '/portfolio');
      router.refresh();
    } catch {
      setError('Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    setError(null);
    try {
      await signIn('google', { callbackUrl });
    } catch {
      setError('Unable to connect to Google. Please try again.');
      setGoogleLoading(false);
    }
  }

  const busy = loading || googleLoading;
  return (
    <AccountForm
      title="Welcome back"
      description="Sign in to your Pulse workspace."
      error={error}
      googleLoading={googleLoading}
      busy={busy}
      onGoogle={handleGoogleSignIn}
      footer={<>Need access? <Link href="/register">Private preview details</Link></>}
    >
      <form onSubmit={handleSubmit} className={styles.form} aria-busy={loading}>
        <AccountField label="Email" type="email" name="email" autoComplete="email" value={email}
          onChange={(event) => setEmail(event.target.value)} error={fieldErrors.email} />
        <AccountField label="Password" type="password" name="password" autoComplete="current-password" value={password}
          onChange={(event) => setPassword(event.target.value)} error={fieldErrors.password} />
        <button className={styles.submit} type="submit" disabled={busy}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AccountForm>
  );
}
