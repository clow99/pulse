'use client';

import { useState, type FormEvent } from 'react';
import { DashboardIcon } from '@/components/dashboard/DashboardIcon';
import { useDashboard } from '@/components/dashboard/DashboardShell';
import { ReportContent } from '@/components/dashboard/ReportContent';
import { ReportTable } from '@/components/dashboard/ReportTable';
import { SiteReportHeader } from '@/components/dashboard/SiteReportHeader';
import { useDashboardResource, useSiteReport } from '@/components/dashboard/useSiteReport';
import { WorkspaceDialog } from '@/components/dashboard/WorkspaceDialog';
import styles from './funnels.module.css';

interface Goal {
  id: string;
  name: string;
  type: 'pageview' | 'event';
  path?: string | null;
  eventName?: string | null;
}

interface GoalReport extends Goal {
  count: number;
  uniqueVisits: number;
  legacyCount: number;
}

interface FunnelReport {
  id: string;
  name: string;
  mode: 'sequential' | 'strict';
  entrants: number;
  completions: number;
  conversionRate: number;
  steps: { goalId: string; name: string; position: number; count: number; dropoffRate: number }[];
}

interface GoalRecipe extends Goal {
  description: string;
  matchType?: string;
  propertyKey?: string;
  propertyValue?: string;
}

type Editor = 'goal' | 'funnel';

async function add(url: string, body: object) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error();
  return res.json();
}

function CreateDialog({ kind, siteId, goals, close, saved }: {
  kind: Editor;
  siteId: string;
  goals: Goal[];
  close: () => void;
  saved: () => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState('pageview');
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState('sequential');
  const [steps, setSteps] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const valid = name.trim() && (kind === 'goal' ? target.trim() : steps.every(Boolean));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !valid) return;
    setBusy(true);
    setError(false);
    const common = { siteId, name: name.trim() };
    try {
      if (kind === 'funnel') {
        await add('/api/funnels', { ...common, mode, goalIds: steps });
      } else {
        const value = target.trim();
        await add('/api/goals', type === 'pageview'
          ? { ...common, type, matchType: value.endsWith('*') ? 'prefix' : 'exact', path: value }
          : { ...common, type, eventName: value });
      }
      saved();
    } catch {
      setBusy(false);
      setError(true);
    }
  }

  return (
    <WorkspaceDialog title={`Create ${kind}`} onClose={close} busy={busy}>
      <form onSubmit={submit} className={styles.form}>
        <label>{kind === 'goal' ? 'Goal name' : 'Funnel name'}
          <input required data-initial-focus maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {kind === 'goal' ? <>
          <label>Goal type
            <select value={type} onChange={(event) => { setType(event.target.value); setTarget(''); }}>
              <option value="pageview">Pageview</option>
              <option value="event">Event</option>
            </select>
          </label>
          <label>{type === 'pageview' ? 'Page path' : 'Event name'}
            <input required maxLength={type === 'pageview' ? 500 : 200} value={target}
              placeholder={type === 'pageview' ? '/pricing' : 'signup_complete'} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <p>{type === 'pageview' ? 'End the path with * to match a group of pages, such as /docs/*.' : 'Use the exact name sent by your tracking code.'}</p>
        </> : <>
          <label>Matching mode
            <select value={mode} onChange={(event) => setMode(event.target.value)}>
              <option value="sequential">Sequential</option>
              <option value="strict">Strict</option>
            </select>
          </label>
          <p>{mode === 'strict' ? 'Visitors must complete the steps in a row, with no other actions between them.' : 'Visitors must complete the steps in order. Other actions can happen between steps.'}</p>
          {steps.map((value, index) => (
            <label key={index}>Step {index + 1}
              <select required value={value} onChange={(event) => setSteps(steps.map((id, i) => i === index ? event.target.value : id))}>
                <option value="">Choose a goal</option>
                {goals.map((goal) => (
                  <option key={goal.id} value={goal.id} disabled={value !== goal.id && steps.includes(goal.id)}>{goal.name}</option>
                ))}
              </select>
            </label>
          ))}
          <div className={styles.actions}>
            {steps.length < Math.min(goals.length, 8) && <button type="button" className="pulse-action-button" onClick={() => setSteps([...steps, ''])}>Add step</button>}
            {steps.length > 2 && <button type="button" className="pulse-action-button" onClick={() => setSteps(steps.slice(0, -1))}>Remove last step</button>}
          </div>
        </>}
        {error && <p role="alert">Couldn’t save the {kind}. Check your entries and try again.</p>}
        <footer className={styles.actions}>
          <button type="button" className="pulse-action-button" disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" className="pulse-action-button primary" disabled={busy || !valid}>{busy ? 'Saving…' : `Add ${kind}`}</button>
        </footer>
      </form>
    </WorkspaceDialog>
  );
}

function Recipes({ siteId, onSave }: { siteId: string; onSave: () => void }) {
  const report = useDashboardResource<GoalRecipe[]>('/api/goals/recipes');
  const [states, setStates] = useState<Record<string, string>>({});

  async function apply(id: string) {
    setStates((current) => ({ ...current, [id]: 'Adding…' }));
    try {
      const data = await add('/api/goals/recipes', { siteId, recipeIds: [id] });
      const status = data.results?.[0]?.status === 'skipped' ? 'Already added' : 'Added';
      setStates((current) => ({ ...current, [id]: status }));
      onSave();
    } catch {
      setStates((current) => ({ ...current, [id]: 'Retry' }));
    }
  }

  return (
    <details className={styles.recipes}>
      <summary>Conversion recipes</summary>
      <p>Add a predefined goal when its path or event matches the one on your site.</p>
      <ReportContent report={{ siteId, ...report }}>
        <div className="pulse-recipe-grid">
          {report.data?.map((recipe) => (
            <div className="pulse-recipe-card" key={recipe.id}>
              <div>
                <strong>{recipe.name}</strong>
                <p>{recipe.description}</p>
                <code>{recipe.path || recipe.eventName}{recipe.matchType === 'prefix' && '*'}{recipe.propertyKey && ` · ${recipe.propertyKey}=${recipe.propertyValue}`}</code>
              </div>
              <div className={styles.actions}>
                <button className="pulse-action-button" onClick={() => apply(recipe.id)}
                  disabled={!!states[recipe.id] && states[recipe.id] !== 'Retry'}
                  aria-label={`${states[recipe.id] || 'Add'} · ${recipe.name}`}>
                  {states[recipe.id] || 'Add'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </ReportContent>
    </details>
  );
}

const goalColumns = [
  { key: 'name', header: 'Goal', render: (name: unknown, row: Record<string, unknown>) => (
    <div className={styles.goal}>
      <strong>{String(name)}</strong>
      <code>{String(row.path || row.eventName || '')}</code>
      {Number(row.legacyCount) > 0 && <small>{Number(row.legacyCount).toLocaleString()} legacy records excluded from visit counts</small>}
    </div>
  ) },
  { key: 'count', header: 'Conversions' },
  { key: 'uniqueVisits', header: 'Visits' },
];

function Funnel({ funnel }: { funnel: FunnelReport }) {
  return (
    <article className={styles.funnel}>
      <header>
        <div>
          <h3>{funnel.name}</h3>
          <p>{funnel.mode === 'strict' ? 'Strict' : 'Sequential'} · {funnel.completions.toLocaleString()} of {funnel.entrants.toLocaleString()} visits converted</p>
        </div>
        <strong>{funnel.entrants ? `${funnel.conversionRate.toFixed(1)}%` : '—'}</strong>
      </header>
      <ol className="pulse-funnel-steps">
        {funnel.steps.map((step, i) => (
          <li key={step.goalId} className="pulse-funnel-step">
            <span>{step.position}</span>
            <span>{step.name}</span>
            <span>{step.count.toLocaleString()}</span>
            <span>{i > 0 && funnel.steps[i - 1].count ? `${step.dropoffRate.toFixed(1)}% drop` : '—'}</span>
            <div aria-hidden="true"><i style={{ width: `${funnel.entrants ? step.count / funnel.entrants * 100 : 0}%` }} /></div>
          </li>
        ))}
      </ol>
    </article>
  );
}

function SiteFunnels() {
  const goals = useSiteReport<GoalReport[]>('goals');
  const funnels = useSiteReport<FunnelReport[]>('funnels');
  const { siteId } = goals;
  const { canManage } = useDashboard();
  const [editor, setEditor] = useState<Editor>();
  const [message, setMessage] = useState('');
  const goalCount = goals.data?.length ?? 0;
  const hasFunnels = !!funnels.data?.length;

  function saved() {
    if (editor === 'goal') goals.retry();
    else funnels.retry();
    setMessage(editor === 'goal' ? 'Goal added.' : 'Funnel added.');
    setEditor(undefined);
  }

  return (
    <div className="pulse-page">
      <SiteReportHeader title="Funnels" description="Goals and conversions" range={goals} />
      {canManage && siteId && (
        <div className={styles.toolbar}>
          <p role="status">{!goals.loading && !goals.error && (goalCount < 2 ? 'Add at least two goals to build a funnel.' : message)}</p>
          <div className={styles.actions}>
            <button className={`pulse-action-button${goalCount < 2 ? ' primary' : ''}`} onClick={() => setEditor('goal')}><DashboardIcon name="plus" />Create goal</button>
            <button className={`pulse-action-button${goalCount >= 2 ? ' primary' : ''}`} disabled={goalCount < 2} onClick={() => setEditor('funnel')}><DashboardIcon name="funnels" />Create funnel</button>
          </div>
        </div>
      )}
      <ReportContent report={funnels}>
        {hasFunnels && <section className="pulse-section">
          <h2 className={styles.heading}>Funnel results</h2>
          {funnels.data?.map((funnel) => <Funnel key={funnel.id} funnel={funnel} />)}
        </section>}
      </ReportContent>
      {siteId && (
        <ReportContent report={goals}>
          {goalCount ? (
            <section className="pulse-section">
              <h2 className={styles.heading}>Goal results</h2>
              <ReportTable columns={goalColumns} data={goals.data ?? []} label="Goal conversions and visits" />
            </section>
          ) : (
            <section className="pulse-overview-state pulse-section">
              <DashboardIcon name="funnels" width={30} height={30} />
              <h2>No goals yet</h2>
              <p>{canManage ? 'Choose an action to measure, such as opening the pricing page or signing up. Use a recipe below or create a custom goal.' : 'Goals and funnels will appear here once a workspace admin has added them.'}</p>
            </section>
          )}
        </ReportContent>
      )}
      {canManage && siteId && <Recipes siteId={siteId} onSave={goals.retry} />}
      {canManage && siteId && editor && (
        <CreateDialog kind={editor} siteId={siteId} goals={goals.data ?? []} close={() => setEditor(undefined)} saved={saved} />
      )}
    </div>
  );
}

export default function FunnelsPage() {
  const { selectedSite } = useDashboard();
  return <SiteFunnels key={selectedSite?.id} />;
}
