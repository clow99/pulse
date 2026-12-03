import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { ProductTour } from '@/components/landing/ProductTour';
import { AgentExample } from '@/components/landing/AgentExample';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { PulseLogo } from '@/components/brand/PulseLogo';
import { DEMO_SNAPSHOT } from '@/lib/demo-data';
import styles from '@/components/landing/landing.module.css';

const title = 'Pulse — Your website, in focus.';
const description =
  'Privacy-first web analytics, uptime monitoring, and AI-source attribution. Explore sample reports and learn about private-preview access.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Pulse',
    title,
    description,
    images: [
      { url: '/opengraph-image', width: 1200, height: 630, alt: 'Pulse privacy-first analytics' },
    ],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
};

const questions = [
  {
    question: 'Can I use Pulse today?',
    answer: (
      <>
        Pulse is in private preview for invited participants. You can explore the sample reports on
        this page, <Link href="/pricing">compare evaluation options</Link>, or{' '}
        <Link href="/login">sign in with an existing account</Link>.
      </>
    ),
  },
  {
    question: 'How does Pulse recognize a visit?',
    answer: (
      <>
        The first-party tracker uses a temporary identifier in session storage to group pageviews
        within a visit. It respects Do Not Track and runs without visitor tracking cookies by
        default. <Link href="/privacy">Read the privacy notice</Link>.
      </>
    ),
  },
  {
    question: 'What does self-hosting require?',
    answer: (
      <>
        The planned self-managed release uses Docker and PostgreSQL. Your team operates the
        database, backups, reverse proxy, and scheduler.{' '}
        <Link href="/self-host">Review the expected setup</Link>.
      </>
    ),
  },
  {
    question: 'Which reports can an AI agent read?',
    answer: (
      <>
        You grant access to individual report scopes and can restrict a token to one site. Supported
        report requests are recorded in the agent audit log. You can revoke a token when the work is
        done.
      </>
    ),
  },
];

const pageRows = DEMO_SNAPSHOT.overview.topPages.slice(0, 3);
const eventRows = DEMO_SNAPSHOT.overview.recentEvents.slice(0, 3);
const sourceRows = DEMO_SNAPSHOT.acquisition.sources.slice(0, 3);
const format = (value: number) => value.toLocaleString('en-US');

export default function LandingPage() {
  return (
    <div className={styles.landingShell}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to main content
      </a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <p className={styles.heroKicker}>
                <i aria-hidden="true" /> Privacy-first web analytics
              </p>
              <h1 id="hero-title">
                Your website,
                <br />
                <em>in focus.</em>
              </h1>
              <p className={styles.heroDescription}>
                See where visitors come from, what they do, and how your site holds up. Bring
                traffic, conversions, and uptime into one workspace.
              </p>
              <div className={styles.heroActions}>
                <a href="#product" className={styles.primaryButton}>
                  Explore the reports <DashboardIcon name="arrow" width={17} height={17} />
                </a>
                <Link href="/demo" className={styles.textLink}>
                  Preview access <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
            <ProductTour />
          </div>
        </section>

        <section className={styles.reportsSection} aria-labelledby="reports-title">
          <div className={styles.sectionInner}>
            <div className={styles.reportsHeading}>
              <div>
                <p className={styles.eyebrow}>Inside the reports</p>
                <h2 id="reports-title">Follow the visitor journey.</h2>
              </div>
              <p>
                Trace a visit from the first referral to the actions that matter to your business.
              </p>
            </div>
            <div className={styles.featureGrid}>
              <article className={styles.feature}>
                <DashboardIcon name="acquisition" width={23} height={23} />
                <h3>Traffic sources</h3>
                <p>Compare campaigns, referrals, and visitors arriving from AI assistants.</p>
                <dl className={styles.featureData}>
                  {sourceRows.map((source) => (
                    <div key={source.label}>
                      <dt>
                        <i aria-hidden="true" style={{ width: `${source.percentage * 2}%` }} />
                        <span>{source.label}</span>
                      </dt>
                      <dd>{source.percentage.toFixed(1)}%</dd>
                    </div>
                  ))}
                </dl>
              </article>
              <article className={styles.feature}>
                <DashboardIcon name="pages" width={23} height={23} />
                <h3>Top pages</h3>
                <p>Find the pages people land on and see where they spend their visits.</p>
                <dl className={styles.featureData}>
                  {pageRows.map((page) => (
                    <div key={page.path}>
                      <dt>
                        <code>{page.path}</code>
                      </dt>
                      <dd>{format(page.pageviews)} views</dd>
                    </div>
                  ))}
                </dl>
              </article>
              <article className={styles.feature}>
                <DashboardIcon name="funnels" width={23} height={23} />
                <h3>Events &amp; goals</h3>
                <p>Measure signups, product milestones, and the steps people take between them.</p>
                <dl className={styles.featureData}>
                  {eventRows.map((event) => (
                    <div key={event.name}>
                      <dt>{event.name}</dt>
                      <dd>{format(event.count)}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            </div>
            <p className={styles.dataCaption}>
              Sample reports · {DEMO_SNAPSHOT.site.domain} · {DEMO_SNAPSHOT.period}
            </p>
          </div>
        </section>

        <section
          id="privacy"
          className={styles.privacySection}
          aria-labelledby="privacy-title"
          tabIndex={-1}
        >
          <div className={styles.sectionInner}>
            <div className={styles.privacyIntro}>
              <p className={styles.eyebrow}>Privacy &amp; collection</p>
              <h2 id="privacy-title">
                Understand a visit.
                <br />
                <em>Respect the visitor.</em>
              </h2>
              <Link href="/privacy" className={styles.textLink}>
                Read the privacy notice <DashboardIcon name="arrow" />
              </Link>
            </div>
            <div className={styles.principles}>
              <article>
                <DashboardIcon name="overview" />
                <div>
                  <h3>Cookie-free by default</h3>
                  <p>
                    A temporary identifier in session storage connects pageviews within a visit.
                  </p>
                </div>
              </article>
              <article>
                <DashboardIcon name="settings" />
                <div>
                  <h3>Visitor preferences</h3>
                  <p>
                    The tracker honors Do Not Track. Site owners can opt in to Core Web Vitals
                    collection.
                  </p>
                </div>
              </article>
              <article>
                <DashboardIcon name="technology" />
                <div>
                  <h3>Your infrastructure</h3>
                  <p>
                    The planned self-managed release runs on Docker and your PostgreSQL database.{' '}
                    <Link href="/self-host">See the requirements</Link>.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section
          id="agents"
          className={styles.agentSection}
          aria-labelledby="agents-title"
          tabIndex={-1}
        >
          <div className={styles.sectionInner}>
            <div className={styles.agentCopy}>
              <p className={styles.eyebrow}>Agent access</p>
              <h2 id="agents-title">
                Give your tools
                <br />
                <em>the right context.</em>
              </h2>
              <p>
                Let an agent read analytics and uptime reports through REST or MCP. Choose its site
                and scopes, audit its requests, and revoke access when the work is done.
              </p>
            </div>
            <AgentExample />
          </div>
        </section>

        <section
          id="questions"
          className={styles.faqSection}
          aria-labelledby="faq-title"
          tabIndex={-1}
        >
          <div className={styles.sectionInner}>
            <h2 id="faq-title">Questions about Pulse</h2>
            <div className={styles.faqList}>
              {questions.map(({ question, answer }) => (
                <details key={question}>
                  <summary>
                    {question}
                    <span aria-hidden="true">+</span>
                  </summary>
                  <div className={styles.faqAnswer}>{answer}</div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="self-hosting" className={styles.accessSection} aria-labelledby="access-title">
          <div className={styles.sectionInner}>
            <div>
              <p className={styles.eyebrow}>Private preview</p>
              <h2 id="access-title">Evaluating Pulse?</h2>
              <p>Hosted and self-managed evaluations are invitation-only.</p>
            </div>
            <Link href="/pricing" className={styles.primaryButton}>
              View evaluation options <DashboardIcon name="arrow" />
            </Link>
          </div>
        </section>
      </main>
      <footer id="landing-footer" className={styles.footer}>
        <div className={styles.sectionInner}>
          <Link href="/" aria-label="Pulse home">
            <PulseLogo width={96} />
          </Link>
          <nav aria-label="Footer navigation">
            <a href="#product">Product tour</a>
            <Link href="/self-host">Self-hosting</Link>
            <Link href="/demo">Preview access</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
