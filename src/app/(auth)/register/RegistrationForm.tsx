'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { AccountField, AccountForm } from '../AccountForm';
import styles from '../account.module.css';
import { registerSchema } from '@/lib/validation';

type FieldKey = 'name' | 'email' | 'password' | 'confirmPassword';

export default function RegistrationForm() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const errors: Partial<Record<FieldKey, string>> = {};
      parsed.error.issues.forEach((issue) => {
        const path = issue.path[0] as FieldKey;
        if (path && !errors[path]) {
          errors[path] = issue.message;
        }
      });
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: parsed.data.name,
          email: parsed.data.email,
          password: parsed.data.password,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Registration failed');
        setLoading(false);
        return;
      }

      const result = await signIn('credentials', {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });

      if (result?.error) {
        router.push('/login');
        router.refresh();
        return;
      }

      router.push('/portfolio');
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    setError(null);
    try {
      await signIn('google', { callbackUrl: '/portfolio' });
    } catch {
      setError('Unable to connect to Google. Please try again.');
      setGoogleLoading(false);
    }
  }

  const busy = googleLoading || loading;
  return (
    <AccountForm
      title="Create your account"
      description="Set up your Pulse workspace."
      error={error}
      googleLoading={googleLoading}
      busy={busy}
      onGoogle={handleGoogleSignIn}
      footer={<>Already have an account? <Link href="/login">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} className={styles.form} aria-busy={loading}>
        <AccountField label="Name" type="text" name="name" autoComplete="name" value={name}
          onChange={(event) => setName(event.target.value)} error={fieldErrors.name} />
        <AccountField label="Email" type="email" name="email" autoComplete="email" value={email}
          onChange={(event) => setEmail(event.target.value)} error={fieldErrors.email} />
        <AccountField label="Password" type="password" name="password" autoComplete="new-password" value={password}
          onChange={(event) => setPassword(event.target.value)} error={fieldErrors.password} />
        <AccountField label="Confirm password" type="password" name="confirmPassword" autoComplete="new-password" value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)} error={fieldErrors.confirmPassword} />
        <button className={styles.submit} type="submit" disabled={busy}>{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AccountForm>
  );
}
