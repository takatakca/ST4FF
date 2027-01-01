// One's own first days, and for a manager every open onboarding.
import { optionNames } from '@/lib/domain/option-name';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Retry } from './Retry';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import type { PageCtx } from '@/lib/core/page';
import { say } from '@/lib/domain/errors';
import { goneName } from '@/lib/domain/format';
import { DOCS, listOnboarding, onboardingOf, progress, SAFETY, STEPS, type DocState, type Onboarding as Record_ } from '@/lib/domain/onboarding';
import { screenStamp } from '@/lib/domain/same-business';
import { employees, listPlanned, weekOf } from '@/lib/domain/staff';
import { localDate } from '@/lib/core/time';

export function DocBadge({ lang, state }: { lang: Lang; state: DocState | undefined }) {
  if (!state) return <Badge>{pick(lang, 'Non demandé', 'Not asked')}</Badge>;
  const [fr, en, tone] = state === 'received' ? ['Reçu', 'Received', 'ok'] as const : state === 'handed' ? ['Remis, à vérifier', 'Handed in, to check', 'brand'] as const : ['Demandé', 'Asked', 'warn'] as const;
  return <Badge tone={tone}>{pick(lang, fr, en)}</Badge>;
}

const row = { display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', padding: '8px 0' } as const;
const label = (lang: Lang, x: readonly [string, string]) => pick(lang, x[0], x[1]);
const count = (lang: Lang, o: Record_) => { const p = progress(o); return <Badge tone={p.done === p.total ? 'ok' : 'warn'}>{p.done} / {p.total}</Badge>; };

export async function Onboarding({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  const manager = ctx.can('staff.schedule');
  const mine = me ? await onboardingOf(mid, me) : null;
  const [all, roster] = manager ? await Promise.all([listOnboarding(mid), employees(mid)]) : [[], null];
  if (roster && !roster.ok) return <Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} />;
  const names = new Map((roster?.ok ? roster.list : []).map((e) => [e.id, e.name]));
  const today = localDate();
  const planned = manager && all.length ? await listPlanned(mid, today, weekOf(today, 4).to) : [];
  const tap = (url: string, text: string, done: string) => <RemoveButton screen={stamp} lang={lang} method="POST" done={done} url={url} label={text} />;
  return (
    <>
      {mine && (
        <Card title={pick(lang, 'Mon intégration', 'My onboarding')} icon="check" right={count(lang, mine)} sub={pick(lang, 'Confirmez ce qu’on vous a montré. Aucune question de santé n’est posée.', 'Confirm what you were shown. No health question is asked.')}>
          <h3>{pick(lang, 'Santé et sécurité au travail', 'Workplace safety')}</h3>
          {Object.entries(SAFETY).map(([k, v]) => (
            <div key={k} style={row}><span style={{ flex: '1 1 220px' }}>{label(lang, v)}</span>{mine.safety[k] ? <Badge tone="ok">{pick(lang, 'Confirmé', 'Confirmed')}</Badge> : tap(`/api/staff/onboarding?safety=${k}`, pick(lang, 'Je confirme', 'I confirm'), 'securite')}</div>
          ))}
          <h3>{pick(lang, 'Documents à remettre (en main propre, aucun fichier ici)', 'Documents to hand in (in person, no file here)')}</h3>
          {Object.entries(DOCS).filter(([k]) => mine.docs[k]).length === 0 && <p className="muted">{pick(lang, 'Aucun document demandé pour l’instant.', 'No document asked for yet.')}</p>}
          {Object.entries(DOCS).filter(([k]) => mine.docs[k]).map(([k, v]) => <div key={k} style={row}><span style={{ flex: '1 1 200px' }}>{label(lang, v)} <DocBadge lang={lang} state={mine.docs[k]} /></span>{mine.docs[k] === 'asked' && tap(`/api/staff/onboarding?handed=${k}`, pick(lang, 'Je l’ai remis', 'I handed it in'), 'remis')}</div>)}
        </Card>
      )}
      {!mine && !manager && <Card title={pick(lang, 'Mon intégration', 'My onboarding')} icon="check"><Empty icon="check">{pick(lang, 'Aucune intégration ouverte pour vous.', 'No onboarding open for you.')}</Empty></Card>}
      {manager && (
        <>
          <Card title={pick(lang, 'Nouvel employé', 'New employee')} icon="plus" sub={pick(lang, 'Ajoutez d’abord la personne dans Clover, puis ouvrez son intégration. Rien n’est envoyé à la personne.', 'Add the person in Clover first, then open their onboarding. Nothing is sent to them.')}>
            <ApiForm action="/api/staff/onboarding" lang={lang} extra={{ forMerchant: stamp }} fields={[{ name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') }, ...[...names].filter(([k]) => !all.some((o) => o.employeeId === k)).map(([value, name]) => ({ value, label: optionNames(names.values()).name(name) }))] }]}
              submit={pick(lang, 'Ouvrir l’intégration', 'Open the onboarding')} done={pick(lang, 'Intégration ouverte.', 'Onboarding opened.')} />
          </Card>
          {all.length === 0 && <Card title={pick(lang, 'Intégrations en cours', 'Open onboardings')} icon="users"><Empty icon="users">{pick(lang, 'Aucune intégration ouverte.', 'No open onboarding.')}</Empty></Card>}
          {all.map((o) => {
            const name = names.get(o.employeeId) ?? goneName(lang, o.employeeId);
            const url = (kind: string, key: string, value: string) => `/api/staff/onboarding?employee=${encodeURIComponent(o.employeeId)}&kind=${kind}&key=${key}&value=${value}`;
            const shift = planned.some((s) => s.employeeId === o.employeeId && s.date >= today);
            return (
              <Card key={o.employeeId} title={name} icon="user" right={count(lang, o)} sub={`${pick(lang, 'Ouverte le', 'Opened')} ${new Date(o.startedAt).toLocaleDateString(lang === 'en' ? 'en-CA' : 'fr-CA', { dateStyle: 'medium' })} · ${shift ? pick(lang, 'un quart est prévu', 'a shift is planned') : pick(lang, 'aucun quart prévu', 'no shift planned')}`}>
                {/* Open while there are few: a tick reloads the screen and must not fold the list being filled. */}
                <details open={all.length <= 3}>
                  <summary style={{ cursor: 'pointer', padding: '8px 0' }}>{pick(lang, 'Voir la liste', 'See the checklist')}</summary>
                  <h3>{pick(lang, 'Étapes', 'Steps')}</h3>
                  {Object.entries(STEPS).map(([k, v]) => <div key={k} style={row}><span style={{ flex: '1 1 200px' }}>{o.steps[k] ? '✓ ' : ''}{label(lang, v)}</span>{tap(url('step', k, o.steps[k] ? '0' : '1'), o.steps[k] ? pick(lang, 'Décocher', 'Untick') : pick(lang, 'Fait', 'Done'), 'etape')}</div>)}
                  <h3>{pick(lang, 'Documents (état seulement)', 'Documents (status only)')}</h3>
                  {Object.entries(DOCS).map(([k, v]) => <div key={k} style={row}><span style={{ flex: '1 1 200px' }}>{label(lang, v)} <DocBadge lang={lang} state={o.docs[k]} /></span>
                    {!o.docs[k] ? tap(url('doc', k, 'asked'), pick(lang, 'Demander', 'Ask'), 'document') : o.docs[k] !== 'received' ? tap(url('doc', k, 'received'), pick(lang, 'Marquer reçu', 'Mark received'), 'document') : tap(url('doc', k, ''), pick(lang, 'Remettre à zéro', 'Reset'), 'document')}</div>)}
                  <h3>{pick(lang, 'Sécurité confirmée par la personne', 'Safety confirmed by the person')}</h3>
                  {Object.entries(SAFETY).map(([k, v]) => <div key={k} style={row}><span>{label(lang, v)}</span><Badge tone={o.safety[k] ? 'ok' : 'plain'}>{o.safety[k] ? pick(lang, 'Confirmé', 'Confirmed') : pick(lang, 'Pas encore', 'Not yet')}</Badge></div>)}
                  <RemoveButton screen={stamp} lang={lang} done="integration" url={`/api/staff/onboarding?employee=${encodeURIComponent(o.employeeId)}`} label={pick(lang, 'Fermer l’intégration', 'Close the onboarding')} confirm={pick(lang, `Fermer l’intégration de ${name} ? La liste cochée sera retirée.`, `Close ${name}’s onboarding? The checklist will be removed.`)} />
                </details>
              </Card>
            );
          })}
        </>
      )}
    </>
  );
}
