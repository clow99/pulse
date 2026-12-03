'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { PulseLogo } from '@/components/brand/PulseLogo';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { createOrgSchema, createSiteSchema } from '@/lib/validation';
import { generateSlug } from '@/lib/slugify';
import { buildTrackingSnippet } from '@/lib/tracking';
import styles from './onboarding.module.css';

const steps = [
  {
    label: 'Organization',
    title: 'Name your organization',
    description: 'Your organization groups the websites and team members you manage in Pulse.',
  },
  {
    label: 'Website',
    title: 'Add your first website',
    description: 'Choose a name for your reports and enter the domain you want to measure.',
  },
  {
    label: 'Snippet',
    title: 'Install the tracker',
    description: 'Place this snippet inside the <head> of each page you want to track.',
  },
  {
    label: 'Verification',
    title: 'Verify installation',
    description: 'Visit a page on your website after publishing the tracking snippet.',
  },
];

const recommendations = {
  'Self-hosted team': [
    { label: 'Manage tracking and Web Vitals', href: '/settings/sites' },
    { label: 'Configure uptime alerts', href: '/settings/monitoring' },
    { label: 'Create an agent token', href: '/settings/agent-tokens' },
  ],
  Agency: [
    { label: 'Add client sites', href: '/settings/sites' },
    { label: 'Create a status page', href: '/settings/monitoring' },
    { label: 'Share and schedule client reports', href: '/settings/reports' },
  ],
  'SaaS or product team': [
    { label: 'Set up goals and funnels', href: '/funnels' },
    { label: 'Track revenue events', href: '/revenue' },
    { label: 'Review AI referral sources', href: '/acquisition' },
  ],
};

type Team = keyof typeof recommendations;

function NextSteps({ siteId }: { siteId: string }) {
  const [team, setTeam] = useState<Team>('Self-hosted team');
  return (
    <details className={styles.recommendations}>
      <summary>More ways to set up your site</summary>
      <div>
        <label htmlFor="team-focus">Show recommendations for</label>
        <select
          id="team-focus"
          value={team}
          onChange={(event) => setTeam(event.target.value as Team)}
        >
          {Object.keys(recommendations).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <ul>
          {recommendations[team].map((task) => (
            <li key={task.href}>
              <Link href={`${task.href}?siteId=${encodeURIComponent(siteId)}`}>
                {task.label}
                <DashboardIcon name="arrow" width={15} height={15} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
};

function Field({ id, label, value, onChange, error, hint, placeholder }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        required
        spellCheck={false}
        autoCapitalize={id === 'name' ? 'words' : 'none'}
        aria-invalid={Boolean(error)}
        aria-describedby={
          [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
        }
      />
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {error && (
        <span id={`${id}-error`} className={styles.fieldError}>
          {error}
        </span>
      )}
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [step, setStep] = useState(0);
  const [orgName, setOrgName] = useState('');
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteDomain, setSiteDomain] = useState('');
  const [site, setSite] = useState<{ id: string; token: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [alreadyComplete, setAlreadyComplete] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [copyMessage, setCopyMessage] = useState('');
  const [check, setCheck] = useState<'waiting' | 'unavailable' | 'verified'>('waiting');
  const submitting = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const codeRef = useRef<HTMLElement>(null);
  const orgSlug = customSlug ?? generateSlug(orgName);
  const snippet = site ? buildTrackingSnippet(site.token) : '';
  const current = steps[step];

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step;
      headingRef.current?.focus();
    }
  }, [step]);

  function moveTo(next: number) {
    setFields({});
    setError('');
    setCopyMessage('');
    setStep(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    setError('');
    setAlreadyComplete(false);
    const result =
      step === 0
        ? createOrgSchema.safeParse({ name: orgName, slug: orgSlug })
        : createSiteSchema.safeParse({ name: siteName, domain: siteDomain });
    if (!result.success) {
      const issues: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const field = String(issue.path[0]);
        issues[field] ??= issue.message;
      }
      setFields(issues);
      const invalid = form.elements.namedItem(Object.keys(issues)[0]);
      if (invalid instanceof HTMLInputElement) invalid.focus();
      return;
    }
    if (step === 0) {
      moveTo(1);
      return;
    }

    submitting.current = true;
    setBusy(true);
    setFields({});
    try {
      const response = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org: { name: orgName, slug: orgSlug },
          site: { name: siteName, domain: siteDomain },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not create the website. Please try again.');
        setAlreadyComplete(
          response.status === 409 && data.error === 'Onboarding is already complete',
        );
        return;
      }

      setSite({ id: data.site.id, token: data.site.token });
      moveTo(2);
      // The site already exists. A session-refresh failure should not repeat creation.
      await updateSession().catch(() => undefined);
    } catch {
      setError('Could not connect to Pulse. Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyMessage('Snippet copied.');
    } catch {
      if (codeRef.current) {
        const range = document.createRange();
        range.selectNodeContents(codeRef.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyMessage('Use your device’s copy command to copy the selected snippet.');
    }
  }

  useEffect(() => {
    if (step !== 3 || !site) return;
    const checkUrl = `/api/sites/check?siteId=${encodeURIComponent(site.id)}`;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function verify() {
      try {
        const response = await fetch(checkUrl, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (data.hasData) {
          setCheck('verified');
          return;
        }
        setCheck('waiting');
      } catch {
        if (controller.signal.aborted) return;
        setCheck('unavailable');
      }
      timer = setTimeout(verify, 3000);
    }
    void verify();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [site, step]);

  useEffect(() => {
    if (check !== 'verified') return;
    const timer = setTimeout(() => {
      router.push('/portfolio');
      router.refresh();
    }, 2000);
    return () => clearTimeout(timer);
  }, [check, router]);

  return (
    <main className={styles.page}>
      <header className={styles.brandBar}>
        <Link href="/" aria-label="Pulse home">
          <PulseLogo width={101} priority />
        </Link>
        <span>Workspace setup</span>
      </header>
      <div className={styles.workspace}>
        <ol className={styles.progress} aria-label="Setup progress">
          {steps.map((item, index) => (
            <li
              key={item.label}
              aria-current={step === index ? 'step' : undefined}
              data-past={index < step}
            >
              <span className={styles.stepNumber} aria-hidden="true">
                {index < step ? <DashboardIcon name="check" width={15} height={15} /> : index + 1}
              </span>
              <span>{item.label}</span>
            </li>
          ))}
        </ol>
        <div className={styles.mainColumn}>
          <section className={styles.panel} aria-labelledby="setup-title">
            <div className={styles.panelHeading}>
              <p className={styles.kicker}>
                Step {step + 1} of {steps.length}
              </p>
              <h1 id="setup-title" ref={headingRef} tabIndex={-1}>
                {current.title}
              </h1>
              <p>{current.description}</p>
            </div>

            {step < 2 && (
              <form onSubmit={submit} noValidate>
                <div className={styles.body} key={step}>
                  {step === 0 ? (
                    <>
                      <Field
                        id="name"
                        label="Organization name"
                        value={orgName}
                        onChange={setOrgName}
                        error={fields.name}
                      />
                      <Field
                        id="slug"
                        label="Organization slug"
                        value={orgSlug}
                        onChange={setCustomSlug}
                        hint="Use lowercase letters, numbers, and dashes."
                        error={fields.slug}
                      />
                    </>
                  ) : (
                    <>
                      <Field
                        id="name"
                        label="Site name"
                        value={siteName}
                        onChange={setSiteName}
                        error={fields.name}
                      />
                      <Field
                        id="domain"
                        label="Domain"
                        value={siteDomain}
                        onChange={setSiteDomain}
                        placeholder="example.com"
                        error={fields.domain}
                      />
                    </>
                  )}
                  {error && (
                    <p role="alert" className={styles.error}>
                      {error}
                      {alreadyComplete && (
                        <>
                          . <Link href="/portfolio">Open your workspace</Link>
                        </>
                      )}
                    </p>
                  )}
                </div>
                <div className={styles.actions}>
                  {step === 1 && (
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => moveTo(0)}
                      disabled={busy}
                    >
                      Back
                    </button>
                  )}
                  <button type="submit" className={styles.primary} disabled={busy}>
                    {busy ? 'Creating website…' : step === 0 ? 'Continue' : 'Create website'}
                    <DashboardIcon name="arrow" width={16} height={16} />
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <>
                <div className={styles.body}>
                  <div className={styles.snippet}>
                    <div>
                      <span>Tracking snippet</span>
                      <button type="button" onClick={copySnippet}>
                        Copy snippet
                      </button>
                    </div>
                    <pre>
                      <code ref={codeRef}>{snippet}</code>
                    </pre>
                  </div>
                  {copyMessage && (
                    <p className={styles.inlineStatus} role="status">
                      {copyMessage}
                    </p>
                  )}
                  <p className={styles.siteMeta}>
                    <DashboardIcon name="globe" width={15} height={15} />
                    {siteDomain}
                  </p>
                </div>
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.primary}
                    onClick={() => {
                      setCheck('waiting');
                      moveTo(3);
                    }}
                  >
                    Verify installation <DashboardIcon name="arrow" width={16} height={16} />
                  </button>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className={styles.body}>
                  <div className={styles.verification} role="status">
                    <DashboardIcon
                      name={check === 'verified' ? 'check' : 'overview'}
                      width={24}
                      height={24}
                    />
                    <div>
                      <strong>
                        {check === 'verified'
                          ? 'First pageview received'
                          : check === 'unavailable'
                            ? 'Verification unavailable'
                            : 'Waiting for the first pageview'}
                      </strong>
                      <p>
                        {check === 'verified'
                          ? 'Opening your workspace…'
                          : check === 'unavailable'
                            ? 'Pulse will check again automatically.'
                            : siteDomain}
                      </p>
                    </div>
                  </div>
                </div>
                {check !== 'verified' && (
                  <div className={styles.actions}>
                    <button type="button" className={styles.secondary} onClick={() => moveTo(2)}>
                      Back to snippet
                    </button>
                    <Link className={styles.primary} href="/portfolio">
                      Skip for now <DashboardIcon name="arrow" width={16} height={16} />
                    </Link>
                  </div>
                )}
              </>
            )}
          </section>
          {site && <NextSteps siteId={site.id} />}
        </div>
      </div>
    </main>
  );
}
