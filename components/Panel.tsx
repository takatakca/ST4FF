import { RosterDown } from './RosterDown';
import { ServerCheck } from './ServerCheck';
import { BoundNotice } from './BoundNotice';
import { optionNames } from '@/lib/domain/option-name';
import { pauseLabel } from '@/lib/domain/pause-label';
import { WeekBound, WEEKS_BACK } from './WeekBound';
import { PositionsCard } from './PositionsCard';
import { PublishCard } from './PublishCard';
import { ShiftNotify } from './ShiftNotify';
import { Timesheets } from './Timesheets';
import { positions } from '@/lib/domain/positions';
import { manualPublish, published } from '@/lib/domain/publish';
import { PlaceTabs } from './PlaceTabs';
import { ShiftPlace } from './PlaceForms';
import { chosen, placeName, placeOf, places } from '@/lib/domain/places';
import { ScheduleBoard } from './ScheduleBoard';
import { Jobs } from './Jobs';
import { Onboarding } from './Onboarding';
import { Report } from './Report';
import { EmployeeFile } from './EmployeeFile';
import { Forecast } from './Forecast';
import { MessageForm } from './MessageForm';
import { forPerson, listReads } from '@/lib/domain/message-reads';
import { reminderHours, soon } from '@/lib/domain/reminders';
import { ShiftNotes, TimeClock } from './Clock';
import { OpenShifts, Requests } from './Requests';
import { listAvailability, outside } from '@/lib/domain/availability';
import { Swaps, WeekTemplates } from './Swaps';
import { SharedWords } from './SharedWords';
import { screenStamp } from '@/lib/domain/same-business';
import { StaleTab } from './StaleTab';
import { Suspense } from 'react';
import { Loading } from './Loading';
import { lastAlerts, lastPay, lastWeek, rememberAlerts, rememberPay, rememberWeek, type Known } from '@/lib/domain/last-week';
import { ExportButtons } from './ExportButtons';
import { Retry } from './Retry';
import { Done, RemoveButton } from './RemoveButton';
import { tierAtLeast } from '@/lib/app';
import { money, pick } from '@/lib/core/i18n';
import type { PageCtx } from '@/lib/core/page';
import { localDate } from '@/lib/core/time';
import { getRules } from '@/lib/domain/rules';
import { say } from '@/lib/domain/errors';
import { matches, param, type Query } from '@/lib/domain/search';
import { ListTools } from './ListTools';
import { PrintButton } from './PrintButton';
import { FirstSteps, ScreenHelp, type Step } from './Guide';
import { SCREEN_HELP } from '@/lib/domain/screen-help';
import { listDeviceKeys } from '@/lib/core/devices';
import { getStore } from '@/lib/core/store';
import { teamWeek } from '@/lib/domain/team-week';
import { dayLabel, duration, num, roleName, goneName, missingName, plain } from '@/lib/domain/format';
import { appTimeZone } from '@/lib/core/time';
import type { ShiftSales } from '@/lib/domain/shift-sales';
import { payroll, period } from '@/lib/domain/payroll';
import { LocationsScreen } from './LocationsScreen';
import { OutboxScreen } from './OutboxScreen';
import { byRole } from '@/lib/domain/role-cost';
import { listRequests } from '@/lib/domain/time-off';
import { listMessages } from '@/lib/domain/messages';
import { listLeave, onLeave, waitingOn } from '@/lib/domain/leave';
import { employees, type Employee, listPlanned, PLANNED, plannedLength, weekOf, weekReport } from '@/lib/domain/staff';
import { AlertLog, AlertSettings } from './AlertCenter';
import { ApiForm } from './ApiForm';
import { Icon } from './icons';
import { Banner, Bars, Card, Empty, Stat } from './ui';
import { Badge } from './Badge';

// ST4FF screens (lib/domain `sections`): the week (hours, cost, labour %), employees, wages, planned schedule.
// The week comes from the address (?week=0 this week, -1 last week…).
// Worked hours only exist for past weeks; planned schedules also go forward (`ahead`).
const weekParam = (q?: Record<string, string>, ahead = 0) => Math.max(-WEEKS_BACK, Math.min(ahead, Math.trunc(Number(q?.week ?? 0)) || 0));
const WEEKS_AHEAD = 53; // every date planShift accepts can be shown

/** What was just removed, said after the row is gone. */
const REMOVED: Record<string, [string, string]> = {
  essai: ['Essai fait : rien n’est parti, aucune voie d’envoi n’est branchée.', 'Tried: nothing left the app, no sending channel is connected.'],
  quart: ['Quart retiré.', 'Shift removed.'],
  conge: ['Congé retiré.', 'Time off removed.'],
  message: ['Message retiré.', 'Message removed.'],
  emplacement: ['Emplacement retiré.', 'Location removed.'],
  approuve: ['Échange approuvé : l’horaire est à jour.', 'Swap approved: the schedule is updated.'],
  refuse: ['Échange refusé : l’horaire ne change pas.', 'Swap refused: the schedule does not change.'],
  accepte: ['Accepté. Un gérant doit encore approuver.', 'Accepted. A manager still has to approve.'],
  decline: ['Demande refusée.', 'Request declined.'],
  annule: ['Demande annulée.', 'Request cancelled.'],
  modele: ['Modèle retiré.', 'Template removed.'],
  congeOk: ['Congé approuvé : l’horaire le signale.', 'Time off approved: the schedule flags it.'],
  congeNon: ['Demande refusée.', 'Request refused.'],
  donne: ['Quart attribué : l’horaire est à jour.', 'Shift given: the schedule is updated.'],
  libre: ['Demande refusée : le quart est de nouveau libre.', 'Request refused: the shift is free again.'],
  clock_in: ['Arrivée pointée.', 'Clocked in.'],
  clock_break: ['Pause commencée.', 'Break started.'],
  clock_resume: ['Pause terminée.', 'Break ended.'],
  clock_out: ['Départ pointé.', 'Clocked out.'],
  lu: ['Lecture notée : l’expéditeur la voit.', 'Noted as read: the sender sees it.'],
  echeance: ['Échéance retirée.', 'Deadline removed.'],
  remis: ['Noté comme remis : un gérant doit le vérifier.', 'Marked as handed in: a manager has to check it.'],
  annonce: ['Annonce mise à jour.', 'Posting updated.'],
  annonceRetiree: ['Annonce retirée.', 'Posting removed.'],
  demandeHative: ['Demande envoyée à un gérant.', 'Request sent to a manager.'],
  hativeOk: ['Arrivée hâtive permise : la personne peut pointer.', 'Early arrival allowed: the person can clock in.'],
  hativeNon: ['Arrivée hâtive refusée.', 'Early arrival refused.'],
  hativeDeja: ['Un autre gérant a déjà répondu à cette arrivée hâtive : votre réponse n’a rien changé.', 'Another manager already answered this early arrival: your answer changed nothing.'],
  securite: ['Confirmation notée.', 'Confirmation recorded.'],
  etape: ['Liste mise à jour.', 'Checklist updated.'],
  document: ['État du document mis à jour.', 'Document status updated.'],
  integration: ['Intégration fermée.', 'Onboarding closed.'],
  poste: ['Poste retiré.', 'Position removed.'],
  pris: ['Demande envoyée. Un gérant doit approuver.', 'Request sent. A manager has to approve.'],
  echangePris: ['Le collègue a déjà un quart à cette heure. Rien n’a été approuvé.', 'The colleague already has a shift at that time. Nothing was approved.'],
  echangeChange: ['Le quart a changé depuis cette demande. Rien n’a été accepté.', 'The shift has changed since this request. Nothing was accepted.'],
  congePris: ['Cet employé a déjà un congé sur une partie de ces jours. Rien n’a été approuvé.', 'This employee already has time off on some of these days. Nothing was approved.'],
  prisAlors: ['Le collègue a déjà un quart à cette heure. Rien n’a été approuvé.', 'The colleague already has a shift at that time. Nothing was approved.'],
  dejaPris: ['Quelqu’un d’autre a déjà demandé ce quart. Rien n’a été envoyé.', 'Someone else has already asked for this shift. Nothing was sent.'],
  verifie: ['Vérification faite.', 'Check done.'],
  vue: ['Alerte marquée vue.', 'Alert marked as seen.'],
  envoi: ['Envoi annulé.', 'Send cancelled.'],
};

export async function Panel(props: { ctx: PageCtx; section: string; query?: Record<string, string> }) {
  const lines = (SCREEN_HELP[props.section] ?? []).map(([fr, en]) => pick(props.ctx.lang, fr, en));
  // hasOwn: « ?fait=constructor » typed in the address must not find a property of every object.
  const asked = props.query?.fait ?? '';
  const done = Object.hasOwn(REMOVED, asked) ? REMOVED[asked] : undefined;
  const who = done && props.query?.qui ? await employees(props.ctx.merchantId!).then((e) => (e.ok ? e.list.find((x) => x.id === props.query?.qui)?.name : undefined)) : undefined;
  return <>{done && <Done text={`${pick(props.ctx.lang, ...done)}${who ? ` (${who})` : ''}`} stamp={props.query?.t ?? ''} />}<Suspense fallback={<Loading lang={props.ctx.lang} what={pick(props.ctx.lang, 'Lecture dans Clover…', 'Reading from Clover…')} />}>{screen(props)}</Suspense><ScreenHelp lang={props.ctx.lang} lines={lines} /><SharedWords lang={props.ctx.lang} /><StaleTab url="/api/staff/screen" screen={screenStamp(props.ctx.session)} lang={props.ctx.lang} /></>;
}

function screen({ ctx, section, query }: { ctx: PageCtx; section: string; query?: Record<string, string> }) {
  switch (section) {
    // Hours and wages are computed only for the roles allowed to see them; the others get the schedule.
    case '': return ctx.can('staff.view') ? <Week ctx={ctx} offset={weekParam(query)} /> : <MyWeek ctx={ctx} offset={weekParam(query, 8)} />;
    case 'employees': return query?.id ? <EmployeeFile ctx={ctx} id={param(query, 'id')} /> : <Employees ctx={ctx} query={query} />;
    case 'wages': return <Wages ctx={ctx} />;
    case 'schedule': return <Schedule ctx={ctx} offset={weekParam(query, WEEKS_AHEAD)} query={query} />;
    case 'messages': return <Messages ctx={ctx} query={query} />;
    case 'swaps': return <><OpenShifts ctx={ctx} /><Swaps ctx={ctx} /></>;
    case 'requests': return <Requests ctx={ctx} />;
    case 'onboarding': return <Onboarding ctx={ctx} />;
    case 'timesheets': return <Timesheets ctx={ctx} offset={weekParam(query)} />;
    case 'jobs': return <Jobs ctx={ctx} />;
    case 'report': return <Report ctx={ctx} offset={weekParam(query, WEEKS_AHEAD)} who={param(query, 'employee')} location={param(query, 'location')} />;
    case 'clock': return <TimeClock ctx={ctx} day={query?.day} />;
    case 'leave': return <TimeOff ctx={ctx} />;
    case 'alerts': return <Alerts ctx={ctx} query={query} />;
    case 'payroll': { const p = period(query?.week, query?.weeks); return <Payroll ctx={ctx} offset={p.offset} weeks={p.weeks} />; }
    case 'outbox': return <Outbox ctx={ctx} query={query} />;
    case 'locations': return <LocationsScreen merchantId={ctx.merchantId!} lang={ctx.lang} stamp={screenStamp(ctx.session)} />;
    default: return null;
  }
}

function WeekNav({ lang, offset, from, to, path, ahead = 0 }: { lang: 'fr' | 'en'; offset: number; from: string; to: string; path: string; ahead?: number }) {
  return (
    <div className="row week-nav">
      {offset > -WEEKS_BACK && <a className="btn ghost" href={`${path}?week=${offset - 1}`} aria-label={pick(lang, 'Semaine précédente', 'Previous week')}><Icon name="chevron" size={16} className="flip" /></a>}
      <strong>{dayLabel(lang, from)} → {dayLabel(lang, to)}</strong>
      {offset < ahead && <a className="btn ghost" href={`${path}?week=${offset + 1}`} aria-label={pick(lang, 'Semaine suivante', 'Next week')}><Icon name="chevron" size={16} /></a>}
      {offset === 0 && <span className="muted small">{pick(lang, 'cette semaine', 'this week')}</span>}
      <WeekBound lang={lang} offset={offset} />
    </div>
  );
}

/** First steps of a new store: each line says where to go; the card leaves once the needed ones are done. */
async function Start({ ctx, roster }: { ctx: PageCtx; roster: Employee[] }) {
  const { lang, merchantId, tier } = ctx;
  const premium = tierAtLeast(tier, 'premium');
  const e = { list: roster };
  const [planned, devices] = await Promise.all([getStore().list(PLANNED, { merchantId: merchantId!, limit: 1 }), listDeviceKeys(merchantId!, 'team')]);
  const steps: Step[] = [{ done: e.list.length > 0, text: pick(lang, 'Ajoutez vos employés dans Clover (Clover → Employés)', 'Add your employees in Clover (Clover → Employees)') }];
  if (ctx.can('staff.wages')) steps.push({ done: e.list.length > 0 && e.list.every((x) => x.wageCents !== null), text: pick(lang, 'Entrez les taux horaires', 'Enter the hourly wages'), href: e.list.length ? '/app/wages' : undefined, go: pick(lang, 'Entrer', 'Enter') });
  if (premium && ctx.can('staff.schedule')) steps.push({ done: planned.length > 0, text: pick(lang, 'Planifiez un premier quart', 'Plan a first shift'), href: e.list.length ? '/app/schedule' : undefined, go: pick(lang, 'Planifier', 'Plan') });
  if (premium && ctx.can('account.devices')) steps.push({ done: devices.length > 0, optional: true, text: pick(lang, 'Branchez un appareil d’équipe pour les messages et l’horaire', 'Connect a team device for messages and schedule'), href: '/app/account/devices', go: pick(lang, 'Créer une clé', 'Create a key') });
  return <FirstSteps lang={lang} steps={steps} />;
}

async function MyWeek({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId, tier } = ctx;
  if (!tierAtLeast(tier, 'premium') || !ctx.can('staff.team_week')) {
    return <Card title={pick(lang, 'Votre semaine', 'Your week')} icon="calendar"><Empty icon="calendar">{pick(lang, 'Les heures et les coûts de l’équipe sont réservés à votre gérant.', 'The team’s hours and costs are for your manager.')}</Empty></Card>;
  }
  const r = await teamWeek(merchantId!, offset, tierAtLeast(tier, 'vip'), ctx.session?.employeeId ?? '');
  if (!r.ok) return <Retry lang={lang} at={nowAt(lang)} text={say(lang, r.error)} wait={pause(r.error)} />;
  const busy = r.days.filter((d) => d.shifts.length || d.off.length);
  return (
    <>
      <WeekNav lang={lang} offset={offset} from={r.from} to={r.to} path="/app" ahead={8} />
      {offset === 0 && <p><a href="/app?week=1">{pick(lang, 'Semaine suivante', 'Next week')}</a></p>}
      <Card title={offset === 0 ? pick(lang, 'Horaire de la semaine', 'This week’s schedule') : pick(lang, 'Horaire', 'Schedule')} icon="calendar" sub={`${dayLabel(lang, r.from)} → ${dayLabel(lang, r.to)}`}>
        {busy.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun quart prévu cette semaine.', 'No shift planned this week.')}</Empty> : (
          <div className="table-wrap"><table><tbody>{busy.map((d) => <tr key={d.date}><td><strong>{dayLabel(lang, d.date, true)}</strong>
            {d.shifts.map((s, i) => <div key={i}>{s.name}{pick(lang, ' : ', ': ')}{s.start} → {s.end}{s.place && ` · ${s.place}`}{s.pause && ` · ${pauseLabel(lang, s.pause)}`}{s.off && <> <Badge tone="stop">{pick(lang, 'En congé', 'Time off')}</Badge></>}{s.note && <div className="muted small">{pick(lang, 'Note : ', 'Note: ')}{s.note}</div>}</div>)}
            {d.off.length > 0 && <div className="muted small">{pick(lang, 'En congé : ', 'Time off: ')}{d.off.join(', ')}</div>}</td></tr>)}</tbody></table></div>
        )}
      </Card>
      <NextShift ctx={ctx} />
      <p><a className="btn" href="/app/clock">{pick(lang, 'Pointeuse', 'Time clock')}</a></p>
      <p><a className="btn" href="/app/swaps">{pick(lang, 'Quarts ouverts et échanges', 'Open shifts and swaps')}</a></p>
      <p><a className="btn ghost" href="/app/requests">{pick(lang, 'Mes disponibilités et congés', 'My availability and time off')}</a></p>
      {ctx.can('staff.read_messages') && <p><a className="btn" href="/app/messages">{pick(lang, 'Voir les messages d’équipe', 'See team messages')}</a></p>}
    </>
  );
}

async function NextShift({ ctx }: { ctx: PageCtx }) {
  const me = ctx.session?.employeeId;
  if (!me) return null;
  const today = localDate();
  const next = soon(published(await listPlanned(ctx.merchantId!, today, weekOf(today, 1).to)).filter((s) => s.employeeId === me), await reminderHours(ctx.merchantId!))[0];
  if (!next) return null;
  const { lang } = ctx;
  const place = tierAtLeast(ctx.tier, 'vip') ? placeName(await places(ctx.merchantId!), next.shift) : '';
  const at = place ? ` · ${place}` : '';
  return <><Banner tone="warn">{pick(lang, `Rappel : votre quart commence dans ${duration(lang, next.minutes)} (${dayLabel(lang, next.shift.date)}, ${next.shift.start}${at}).`, `Reminder: your shift starts in ${duration(lang, next.minutes)} (${dayLabel(lang, next.shift.date)}, ${next.shift.start}${at}).`)}{next.shift.pause && <div>{pauseLabel(lang, next.shift.pause)}</div>}{next.shift.note && <div>{pick(lang, 'Note : ', 'Note: ')}{next.shift.note}</div>}</Banner><ShiftNotify lang={lang} shiftId={next.shift.id} text={pick(lang, `Votre quart commence à ${next.shift.start}.`, `Your shift starts at ${next.shift.start}.`)} /></>;
}

/** While Clover is read again, the hours read a few minutes ago stay on screen, dated. */
function Week({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const w = weekOf(localDate(), offset);
  const known = lastWeek(ctx.merchantId!, w.from);
  if (!known) return <WeekRead ctx={ctx} offset={offset} />;
  return (
    <Suspense fallback={<><Loading lang={ctx.lang} what={pick(ctx.lang, 'Relecture dans Clover…', 'Reading Clover again…')} /><KnownHours lang={ctx.lang} known={known} /></>}>
      <WeekRead ctx={ctx} offset={offset} />
    </Suspense>
  );
}

function KnownHours({ lang, known }: { lang: 'fr' | 'en'; known: Known }) {
  const at = new Date(known.at).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <Card title={pick(lang, 'Heures par employé', 'Hours per employee')} icon="chart" sub={pick(lang, `Dernière lecture à ${at} : ${num(lang, known.totalHours)} h en tout. Les chiffres peuvent avoir changé.`, `Last read at ${at}: ${num(lang, known.totalHours)} h in total. Figures may have changed.`)}>
      <Bars rows={known.rows.slice(0, FOLD).map((x) => ({ label: markFirst(x.name), value: x.hours, shown: `${num(lang, x.hours)} h` }))} empty={pick(lang, 'Aucune heure à la dernière lecture.', 'No hours at the last reading.')} />
    </Card>
  );
}

async function WeekRead({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId, tier } = ctx;
  const w = weekOf(localDate(), offset);
  const asked = Date.now();
  const r = await weekReport(merchantId!, w.from, w.to);
  if (!r.ok) {
    const known = lastWeek(merchantId!, w.from);
    return <><Retry lang={ctx.lang} at={nowAt(ctx.lang)} text={say(ctx.lang, r.error)} wait={pause(r.error)} />{known && <KnownHours lang={lang} known={known} />}</>;
  }
  rememberWeek(merchantId!, w.from, r.rows, r.totalHours, asked);
  const premium = tierAtLeast(tier, 'premium');
  // No wage entered for anyone yet: the cost is unknown, not zero.
  const costKnown = r.rows.some((x) => x.costCents !== null);
  const pct = premium && costKnown && r.salesCents ? Math.round((r.costCents / r.salesCents) * 1000) / 10 : null;
  const showCost = ctx.can('staff.wages');
  // People who worked but have no wage: the cost and the % are then lower than the truth, and the screen says it.
  const missing = r.rows.filter((x) => x.hours > 0 && x.costCents === null).length;
  return (
    <>
      <WeekNav lang={lang} offset={offset} from={w.from} to={w.to} path="/app" />
      {offset === 0 && <Start ctx={ctx} roster={r.roster} />}
      {r.rows.length > 0 && <PrintButton label={pick(lang, 'Imprimer le résumé', 'Print the summary')} />}
      <p className="muted small">{LEFT_OUT(lang)}</p>
      {premium && r.salesCents === null && <Retry lang={lang} at={nowAt(lang)} text={pick(lang, 'Ventes non lues dans Clover : le % des ventes et les ventes par jour manquent. Les heures sont complètes.', 'Sales could not be read from Clover: the % of sales and daily sales are missing. Hours are complete.')} wait={30} />}
      {showCost && costKnown && missing > 0 && <Banner tone="warn">{pick(lang, `Coût partiel : ${missing} employé(s) sans taux horaire. Le coût et le % sont plus bas que la réalité.`, `Partial cost: ${missing} employee(s) without a wage. Cost and % are lower than reality.`)} <a href="/app/wages">{pick(lang, 'Entrer les taux', 'Enter the wages')}</a></Banner>}
      <div className="grid">
        <Stat label={pick(lang, 'Heures', 'Hours')} value={num(lang, r.totalHours)} note={`${plain(lang, r.rows.length)} ${pick(lang, r.rows.length > 1 ? 'employés' : 'employé', r.rows.length === 1 ? 'employee' : 'employees')}`} />
        {showCost && <Stat label={pick(lang, 'Coût de main-d’œuvre', 'Labour cost')} value={costKnown ? money(r.costCents, lang) : '—'} note={!r.rows.length ? '' : costKnown ? (missing ? pick(lang, 'partiel', 'partial') : pick(lang, 'selon les taux entrés', 'from the wages entered')) : <a href="/app/wages">{pick(lang, 'Entrez les taux horaires', 'Enter the hourly wages')}</a>} />}
        {premium && showCost && <Stat label={pick(lang, '% des ventes', '% of sales')} value={pct === null ? '—' : `${missing ? '≥ ' : ''}${num(lang, pct)} %`} tone={pct !== null && pct > 35 ? 'warn' : undefined} note={r.salesCents === null ? '' : `${pick(lang, 'ventes', 'sales')} ${money(r.salesCents, lang)}`} />}
        <Stat label={pick(lang, 'Quarts ouverts', 'Open shifts')} value={r.rows.filter((x) => x.open).length} tone={r.rows.some((x) => x.longOpen) ? 'stop' : undefined} />
      </div>
      <Card title={pick(lang, 'Heures par employé', 'Hours per employee')} icon="chart">
        <Bars rows={r.rows.map((x) => ({ label: markFirst(x.name), value: x.hours, shown: `${num(lang, x.hours)} h`, note: premium && x.plannedHours ? `${pick(lang, 'prévu', 'planned')} ${num(lang, x.plannedHours)} h` : undefined })).slice(0, FOLD)} empty={pick(lang, 'Aucun quart cette semaine dans Clover. Les heures apparaissent quand vos employés pointent.', 'No shift this week in Clover. Hours show once your employees clock in.')} />
        {r.rows.length > FOLD && <details><summary>{pick(lang, `Voir les ${r.rows.length - FOLD} autres employés`, `Show the other ${r.rows.length - FOLD} employees`)}</summary><Bars rows={r.rows.map((x) => ({ label: markFirst(x.name), value: x.hours, shown: `${num(lang, x.hours)} h`, note: premium && x.plannedHours ? `${pick(lang, 'prévu', 'planned')} ${num(lang, x.plannedHours)} h` : undefined })).slice(FOLD)} empty="" /></details>}
      </Card>
      {premium && showCost && r.rows.length > 0 && (
        <Card title={pick(lang, 'Jour par jour', 'Day by day')} icon="calendar" sub={pick(lang, 'Coût au taux de base (les heures supplémentaires se comptent à la semaine). Ventes encaissées avant taxes.', 'Cost at the base wage (overtime is counted per week). Collected sales before tax.')}>
          <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Jour', 'Day')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th><th className="right">{pick(lang, 'Coût', 'Cost')}</th><th className="right">{pick(lang, 'Ventes · %', 'Sales · %')}</th></tr></thead>
            <tbody>{r.days.map((d) => {
              const share = d.costCents !== null && d.salesCents ? Math.round((d.costCents / d.salesCents) * 1000) / 10 : null;
              return <tr key={d.date}><td className="nowrap">{dayLabel(lang, d.date)}</td><td className="right">{d.hours ? num(lang, d.hours, 2) : '—'}</td><td className="right">{d.costCents === null ? '—' : money(d.costCents, lang)}{d.missingWages > 0 && d.costCents !== null && <div className="muted small">{pick(lang, 'partiel', 'partial')}</div>}</td><td className="right">{d.salesCents === null ? '—' : money(d.salesCents, lang)}{share !== null && <div><Badge tone={d.missingWages ? 'plain' : share > 35 ? 'warn' : 'ok'}>{d.missingWages ? '≥ ' : ''}{num(lang, share)} %</Badge></div>}</td></tr>;
            })}</tbody></table></div>
        </Card>
      )}
      {premium && showCost && r.rows.length > 0 && (
        <Card title={pick(lang, 'Par rôle', 'By role')} icon="shield" sub={pick(lang, 'Coût au taux de base, en part des ventes encaissées de la semaine avant taxes.', 'Cost at the base wage, as a share of the week’s collected sales before tax.')}>
          {byRole(r.rows, r.salesCents).map((x) => (
            <div key={x.role} style={{ padding: '8px 0' }}><strong>{x.role ? roleName(lang, x.role) : pick(lang, 'Rôle inconnu', 'Unknown role')}</strong>
              <div className="muted small">{num(lang, x.hours, 2)} h · {x.costCents === null ? pick(lang, 'coût inconnu : aucun taux entré', 'cost unknown: no wage entered') : `${pick(lang, 'coût', 'cost')} ${money(x.costCents, lang)}${x.partial ? ` (${pick(lang, 'partiel', 'partial')})` : ''}`}{x.share === null ? '' : ` · ${num(lang, x.share, 1)} % ${pick(lang, 'des ventes', 'of sales')}`}</div></div>
          ))}
        </Card>
      )}
      {premium && showCost && <ShiftTable lang={lang} shifts={r.shifts} />}
      {r.rows.length > 0 && (
        <Card title={pick(lang, 'Détail', 'Detail')} icon="list">
          <><div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th>{showCost && <th className="right">{pick(lang, 'Coût', 'Cost')}</th>}</tr></thead>
            <tbody>{r.rows.slice(0, LONG).map((x) => <tr key={x.employeeId}><td style={{ overflowWrap: 'anywhere' }}>{x.name}<div className="muted small">{x.role ? `${roleName(lang, x.role)} · ` : ''}{x.shifts} {pick(lang, x.shifts > 1 ? 'quarts' : 'quart', x.shifts === 1 ? 'shift' : 'shifts')}</div>{x.longOpen ? <Badge tone="stop">{pick(lang, 'Quart ouvert > 12 h', 'Shift open > 12 h')}</Badge> : x.open ? <Badge tone="ok">{pick(lang, 'En poste', 'On shift')}</Badge> : null}</td><td className="right">{num(lang, x.hours, 2)}{premium && x.plannedHours > 0 && <div className="muted small">{pick(lang, 'prévu', 'planned')} {num(lang, x.plannedHours, 2)}</div>}</td>{showCost && <td className="right nowrap">{x.costCents === null ? <a href="/app/wages">{pick(lang, 'taux ?', 'wage?')}</a> : money(x.costCents, lang)}</td>}</tr>)}</tbody></table></div>{r.rows.length > LONG && <details><summary>{pick(lang, `Voir les ${r.rows.length - LONG} autres employés`, `Show the other ${r.rows.length - LONG} employees`)}</summary><div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th>{showCost && <th className="right">{pick(lang, 'Coût', 'Cost')}</th>}</tr></thead>
            <tbody>{r.rows.slice(LONG).map((x) => <tr key={x.employeeId}><td style={{ overflowWrap: 'anywhere' }}>{x.name}<div className="muted small">{x.role ? `${roleName(lang, x.role)} · ` : ''}{x.shifts} {pick(lang, x.shifts > 1 ? 'quarts' : 'quart', x.shifts === 1 ? 'shift' : 'shifts')}</div>{x.longOpen ? <Badge tone="stop">{pick(lang, 'Quart ouvert > 12 h', 'Shift open > 12 h')}</Badge> : x.open ? <Badge tone="ok">{pick(lang, 'En poste', 'On shift')}</Badge> : null}</td><td className="right">{num(lang, x.hours, 2)}{premium && x.plannedHours > 0 && <div className="muted small">{pick(lang, 'prévu', 'planned')} {num(lang, x.plannedHours, 2)}</div>}</td>{showCost && <td className="right nowrap">{x.costCents === null ? <a href="/app/wages">{pick(lang, 'taux ?', 'wage?')}</a> : money(x.costCents, lang)}</td>}</tr>)}</tbody></table></div></details>}</>
        </Card>
      )}
    </>
  );
}

async function Messages({ ctx, query }: { ctx: PageCtx; query?: Query }) {
  const { lang, merchantId } = ctx;
  const canPost = ctx.can('staff.post_messages');
  const me = ctx.session?.employeeId ?? '';
  const [every, reads, team] = await Promise.all([listMessages(merchantId!, 10_000), listReads(merchantId!), canPost ? employees(merchantId!) : null]);
  // Whoever writes sees everything; the others see the team's messages and their own.
  const all = canPost ? every : every.filter((m) => forPerson(m, me));
  const people = team?.ok ? team.list : [];
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? missingName(lang, id, !team || team.ok);
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(merchantId!) : { list: [], home: {} };
  const here = canPost ? chosen(where, param(query, 'location'))?.id ?? '' : '';
  const jobs = await positions(merchantId!);
  const q = param(query, 'q');
  // For a location: what everyone got, and what was addressed to someone of that location.
  const found = all.filter((m) => matches(q, m.text, m.author) && (!here || !m.to?.length || m.to.some((id) => where.home[id] === here)));
  const list = found.slice(0, 50);
  return (
    <>
      {team && !team.ok && <RosterDown lang={lang} error={team.error} />}
      {canPost && (
        <Card title={pick(lang, 'Écrire à l’équipe', 'Write to the team')} icon="chat" sub={pick(lang, 'Gardé 90 jours. N’y mettez aucun renseignement personnel sensible.', 'Kept 90 days. Do not put sensitive personal information here.')}>
          <MessageForm lang={lang} screen={screenStamp(ctx.session)} people={people.map((p) => ({ id: p.id, name: p.name, roleLabel: p.role ? roleName(lang, p.role) : '', placeLabel: chosen(where, where.home[p.id] ?? '')?.name ?? '', jobLabel: jobs.list.find((x) => x.id === jobs.of[p.id])?.name ?? '' }))} />
        </Card>
      )}
      {ctx.can('account.devices') && <p className="muted small">{pick(lang, 'Sur un appareil du commerce : ouvrez ', 'On a store device: open ')}<a href="/team">/team</a>{pick(lang, ' et collez une clé créée dans ', ' and paste a key made in ')}<a href="/app/account/devices">{pick(lang, 'Compte → Appareils', 'Account → Devices')}</a>.</p>}
      {canPost && <PlaceTabs lang={lang} list={where.list} current={here} path="/app/messages" />}
      {all.length > 0 && <ListTools lang={lang} path="/app/messages" q={q} placeholder={pick(lang, 'Mot ou auteur', 'Word or author')} found={found.length} total={all.length} />}
      <Card title={pick(lang, 'Messages', 'Messages')} icon="list" right={<Badge>{plain(lang, all.length)}</Badge>}>
        {all.length === 0 ? <Empty icon="chat">{canPost ? pick(lang, 'Aucun message. Écrivez le premier ci-dessus.', 'No message. Write the first one above.') : pick(lang, 'Aucun message pour l’instant.', 'No message yet.')}</Empty> : found.length === 0 ? <Empty icon="chat">{pick(lang, 'Aucun résultat.', 'No result.')}</Empty> : (
          <><div className="table-wrap"><table><tbody>{list.map((m) => <tr key={m.id}><td style={{ overflowWrap: 'anywhere' }}>{m.to?.length ? <Badge tone="brand">{canPost ? pick(lang, `Pour ${m.to.map(nameOf).join(', ')}`, `To ${m.to.map(nameOf).join(', ')}`) : pick(lang, 'Pour vous', 'For you')}</Badge> : null}<div>{m.text}</div>{m.file && <div><a href={`/api/staff/messages/file?id=${m.id}`} download>{pick(lang, 'Pièce jointe : ', 'Attachment: ')}{m.file.name}</a> <span className="muted small">({Math.max(1, Math.round(m.file.size / 1024))} {pick(lang, 'Ko', 'KB')})</span></div>}{canPost && <div className="muted small">{(() => { const who = (reads.get(m.id) ?? []).map((r) => r.employeeId); const waiting = (m.to ?? people.map((p) => p.id)).filter((id) => !who.includes(id) && id !== m.by); return pick(lang, `Lu par ${plain(lang, who.length)}${who.length ? ` : ${who.map(nameOf).join(', ')}` : ''}${waiting.length ? ` · pas encore : ${waiting.slice(0, 8).map(nameOf).join(', ')}${waiting.length > 8 ? '…' : ''}` : ''}`, `Read by ${plain(lang, who.length)}${who.length ? `: ${who.map(nameOf).join(', ')}` : ''}${waiting.length ? ` · not yet: ${waiting.slice(0, 8).map(nameOf).join(', ')}${waiting.length > 8 ? '…' : ''}` : ''}`); })()}</div>}{me && me !== m.by && forPerson(m, me) && ((reads.get(m.id) ?? []).some((r) => r.employeeId === me) ? <div><Badge tone="ok">{pick(lang, 'Vous avez lu', 'You read it')}</Badge></div> : <div style={{ marginTop: 6 }}><RemoveButton screen={screenStamp(ctx.session)} lang={lang} method="POST" done="lu" url={`/api/staff/messages/read?id=${m.id}`} label={pick(lang, 'J’ai lu', 'I have read it')} /></div>)}<div className="muted small">{m.author} · {new Date(m.at).toLocaleString(lang === 'en' ? 'en-CA' : 'fr-CA', { timeZone: appTimeZone(), dateStyle: 'medium', timeStyle: 'short' })}</div></td>{canPost && <td className="right"><RemoveButton screen={screenStamp(ctx.session)} lang={lang} done="message" url={`/api/staff/messages?id=${m.id}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, `Retirer le message de ${m.author} (« ${m.text.slice(0, 40)}${m.text.length > 40 ? '…' : ''} ») pour toute l’équipe ?`, `Remove ${m.author}’s message (“${m.text.slice(0, 40)}${m.text.length > 40 ? '…' : ''}”) for the whole team?`)} /></td>}</tr>)}</tbody></table></div>{found.length > list.length && <p className="muted small">{pick(lang, `Les ${plain(lang, list.length)} plus récents sur ${plain(lang, found.length)} sont affichés.`, `Showing the ${plain(lang, list.length)} most recent of ${plain(lang, found.length)}.`)}</p>}</>
        )}
      </Card>
    </>
  );
}

async function TimeOff({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const [e, all] = await Promise.all([employees(merchantId!), listLeave(merchantId!)]);
  if (!e.ok) return <Retry lang={ctx.lang} at={nowAt(ctx.lang)} text={say(ctx.lang, e.error)} wait={pause(e.error)} />;
  const names = new Map(e.list.map((x) => [x.id, x.name]));
  const today = localDate();
  const list = all.filter((l) => l.to >= today);
  return (
    <>
      <Card title={pick(lang, 'Congés à venir et en cours', 'Current and upcoming time off')} icon="calendar" right={<Badge>{plain(lang, list.length)}</Badge>}>
        {list.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun congé à venir. Notez-en un ci-dessous.', 'No upcoming time off. Note one below.')}</Empty> : (
          <div className="table-wrap"><table><tbody>{list.map((l) => <tr key={l.id}><td style={{ overflowWrap: 'anywhere' }}>{names.get(l.employeeId) ?? goneName(lang, l.employeeId)}{l.from <= today && <> <Badge tone="warn">{pick(lang, 'En cours', 'Now')}</Badge></>}<div className="muted small">{dayLabel(lang, l.from)}{l.to !== l.from && <> → {dayLabel(lang, l.to)}</>}</div></td><td className="right"><RemoveButton screen={screenStamp(ctx.session)} lang={lang} done="conge" url={`/api/staff/leave?id=${l.id}`} label={pick(lang, 'Retirer', 'Remove')} who={l.employeeId} confirm={pick(lang, `Retirer le congé de ${names.get(l.employeeId) ?? goneName(lang, l.employeeId)}, du ${dayLabel(lang, l.from)} au ${dayLabel(lang, l.to)} ?`, `Remove ${names.get(l.employeeId) ?? goneName(lang, l.employeeId)}’s time off, ${dayLabel(lang, l.from)} to ${dayLabel(lang, l.to)}?`)} /></td></tr>)}</tbody></table></div>
        )}
      </Card>
      <Card title={pick(lang, 'Noter un congé', 'Note time off')} icon="plus" sub={pick(lang, 'Aucun motif à inscrire. Pour une seule journée, laissez la fin vide.', 'No reason to enter. For a single day, leave the end empty.')}>
        {e.list.length === 0 ? <NoStaff lang={lang} /> : <ServerCheck lang={lang} url="/api/staff/leave" need={['employeeId', 'from']} times={[]} extra={{ forMerchant: screenStamp(ctx.session) }}><BoundNotice lang={lang} rules={{ to: { kind: 'notBefore', other: 'from', maxDays: 120 } }}><ApiForm action="/api/staff/leave" extra={{ forMerchant: screenStamp(ctx.session) }} lang={lang} fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [choose(lang), ...e.list.map((s) => ({ value: s.id, label: optionNames(e.list.map((x) => x.name)).name(s.name) }))] },
          { name: 'from', label: pick(lang, 'Début', 'Start'), type: 'date', required: true },
          { name: 'to', label: pick(lang, 'Fin', 'End'), type: 'date' },
        ]} submit={pick(lang, 'Enregistrer', 'Save')} result={pick(lang, 'Congé noté pour {name} : du {leave.from} au {leave.to}.{past? Vérifiez l’année : un congé passé n’apparaît pas dans la liste.|}{far? Vérifiez l’année : c’est dans plus d’un an.|}', 'Time off noted for {name}: {leave.from} to {leave.to}.{past? Check the year: past time off is not listed.|}{far? Check the year: this is more than a year ahead.|}')} /></BoundNotice></ServerCheck>}
      </Card>
    </>
  );
}

async function Alerts({ ctx, query }: { ctx: PageCtx; query?: Query }) {
  const { lang, merchantId } = ctx;
  const rules = await getRules(merchantId!); // local: the rules never wait for Clover
  const roster = employees(merchantId!);
  return (
    <>
      <Suspense fallback={<Loading lang={lang} what={pick(lang, 'Lecture des pointages dans Clover…', 'Reading clock-ins from Clover…')} />}>
        <AlertWeek ctx={ctx} rules={rules} />
      </Suspense>
      <Suspense fallback={<Loading lang={lang} what={pick(lang, 'Lecture du journal…', 'Reading the log…')} />}>
        <AlertNamedLog ctx={ctx} query={query} roster={roster} />
      </Suspense>
      {ctx.can('staff.wages') && <AlertSettings merchantId={merchantId!} lang={lang} stamp={screenStamp(ctx.session)} />}
      {ctx.can('staff.wages') && (
        <Card title={pick(lang, 'Règles', 'Rules')} icon="shield" sub={pick(lang, 'Valeurs de départ tirées des normes générales du Québec ; des exceptions existent. À vérifier pour votre commerce.', 'Starting values from Québec general standards; exceptions exist. Check them for your business.')}>
          <BoundNotice lang={lang} rules={{ weekHours: { kind: 'number', min: 1, max: 80 }, multiplier: { kind: 'number', min: 1, max: 3 }, breakAfterHours: { kind: 'number', min: 1, max: 12 }, lateGraceMinutes: { kind: 'number', min: 0, max: 120 } }}><ApiForm action="/api/staff/rules" extra={{ forMerchant: screenStamp(ctx.session) }} method="PUT" fields={[
            { name: 'weekHours', label: pick(lang, 'Semaine normale (h)', 'Normal week (h)'), type: 'number', required: true, defaultValue: String(rules.weekHours) },
            { name: 'multiplier', label: pick(lang, 'Taux des heures sup.', 'Overtime rate'), type: 'number', required: true, defaultValue: String(rules.multiplier) },
            { name: 'breakAfterHours', label: pick(lang, 'Pause après (h)', 'Break after (h)'), type: 'number', required: true, defaultValue: String(rules.breakAfterHours) },
            { name: 'lateGraceMinutes', label: pick(lang, 'Tolérance de retard (min)', 'Late grace (min)'), type: 'number', required: true, defaultValue: String(rules.lateGraceMinutes) },
            { name: 'notify', label: pick(lang, 'Signaler à la Suite TAKATAK (sans noms)', 'Tell the TAKATAK Suite (no names)'), type: 'select', defaultValue: String(rules.notify), options: [{ value: '0', label: pick(lang, 'Non', 'No') }, { value: '1', label: pick(lang, 'Oui', 'Yes') }] },
          ]} submit={pick(lang, 'Enregistrer', 'Save')} result="{said}" done={pick(lang, 'Règles enregistrées.', 'Rules saved.')} /></BoundNotice>
        </Card>
      )}
    </>
  );
}

async function AlertNamedLog({ ctx, query, roster }: { ctx: PageCtx; query?: Query; roster: ReturnType<typeof employees> }) {
  const e = await roster;
  return <AlertLog stamp={screenStamp(ctx.session)} query={query} merchantId={ctx.merchantId!} lang={ctx.lang} names={new Map((e.ok ? e.list : []).map((x) => [x.id, x.name]))} />;
}

/** The alerts of the earlier reading, dated: never presented as this week's complete list. */
function KnownAlerts({ lang, known }: { lang: 'fr' | 'en'; known: NonNullable<ReturnType<typeof lastAlerts>> }) {
  const at = new Date(known.at).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <Card title={pick(lang, 'Alertes à la dernière lecture', 'Alerts at the last reading')} icon="clock" sub={pick(lang, `Dernière lecture à ${at} : ${plain(lang, known.list.length)} alerte(s). Il peut en manquer depuis.`, `Last read at ${at}: ${plain(lang, known.list.length)} alert(s). Some may be missing since.`)}>
      <ul style={{ margin: 0, paddingLeft: 18 }}>{known.list.slice(0, 10).map((a, i) => <li key={i}>{a.label} · {a.name} · {dayLabel(lang, a.date)} · {duration(lang, a.minutes)}</li>)}</ul>
    </Card>
  );
}

async function AlertWeek({ ctx, rules }: { ctx: PageCtx; rules: Awaited<ReturnType<typeof getRules>> }) {
  const { lang, merchantId } = ctx;
  const w = weekOf(localDate(), 0);
  const label = { open: pick(lang, 'Quart non fermé', 'Shift left open'), late: pick(lang, 'Retard', 'Late'), break: pick(lang, 'Pause à vérifier', 'Break to check') };
  const asked = Date.now();
  const r = await weekReport(merchantId!, w.from, w.to);
  if (!r.ok) {
    const known = lastAlerts(merchantId!, w.from);
    return <><Retry lang={lang} at={nowAt(lang)} text={say(lang, r.error)} wait={pause(r.error)} />{known && <KnownAlerts lang={lang} known={known} />}</>;
  }
  rememberAlerts(merchantId!, w.from, r.alerts.map((a) => ({ label: label[a.kind], name: a.name, date: a.date, minutes: a.minutes })), asked);
  return (
      <Card title={pick(lang, 'Cette semaine', 'This week')} icon="megaphone" right={<Badge>{plain(lang, r.alerts.length)}</Badge>} sub={pick(lang, `Retard : plus de ${rules.lateGraceMinutes} min. Pause : bloc de plus de ${plain(lang, rules.breakAfterHours)} h sans coupure dans Clover.`, `Late: more than ${rules.lateGraceMinutes} min. Break: a block longer than ${plain(lang, rules.breakAfterHours)} h with no split in Clover.`)}>
        {r.alerts.length === 0 ? <Empty icon="check">{pick(lang, 'Aucune alerte.', 'No alert.')}</Empty> : (
          <><div className="table-wrap"><table><tbody>{r.alerts.slice(0, LONG).map((a, i) => <tr key={i}><td style={{ overflowWrap: 'anywhere' }}><Badge tone={a.kind === 'open' ? 'stop' : 'warn'}>{label[a.kind]}</Badge><div className="muted small">{dayLabel(lang, a.date)} · {a.name}</div></td><td className="right nowrap">{duration(lang, a.minutes)}</td></tr>)}</tbody></table></div>{r.alerts.length > LONG && <details><summary>{pick(lang, `Voir les ${r.alerts.length - LONG} autres alertes`, `Show the other ${r.alerts.length - LONG} alerts`)}</summary><div className="table-wrap"><table><tbody>{r.alerts.slice(LONG).map((a, i) => <tr key={i}><td style={{ overflowWrap: 'anywhere' }}><Badge tone={a.kind === 'open' ? 'stop' : 'warn'}>{label[a.kind]}</Badge><div className="muted small">{dayLabel(lang, a.date)} · {a.name}</div></td><td className="right nowrap">{duration(lang, a.minutes)}</td></tr>)}</tbody></table></div></details>}</>
        )}
      </Card>
  );
}

async function Outbox({ ctx, query }: { ctx: PageCtx; query?: Query }) {
  const roster = await employees(ctx.merchantId!);
  return <OutboxScreen stamp={screenStamp(ctx.session)} query={query} merchantId={ctx.merchantId!} lang={ctx.lang} names={new Map((roster.ok ? roster.list : []).map((x) => [x.id, x.name]))} />;
}

function Payroll({ ctx, offset, weeks }: { ctx: PageCtx; offset: number; weeks: number }) {
  const { lang, merchantId } = ctx;
  const from = weekOf(localDate(), offset - (weeks - 1)).from; const to = weekOf(localDate(), offset).to;
  const known = lastPay(merchantId!, `${from}:${to}`);
  return (
    <>
      <Banner tone="warn">{LEFT_OUT(lang)}</Banner>
      <Card title={pick(lang, 'Période', 'Period')} icon="calendar" sub={`${dayLabel(lang, from)} → ${dayLabel(lang, to)}`}>
        <div className="row">
          {[1, 2, 4].map((n) => <a key={n} className={`btn${n === weeks ? '' : ' ghost'}`} href={`/app/payroll?week=${offset}&weeks=${n}`}>{n} {pick(lang, n > 1 ? 'semaines' : 'semaine', n > 1 ? 'weeks' : 'week')}</a>)}
          <a className="btn ghost" href={`/app/payroll?week=${offset - weeks}&weeks=${weeks}`}>{pick(lang, 'Période précédente', 'Previous period')}</a>
          {offset < 0 && <a className="btn ghost" href={`/app/payroll?week=${Math.min(0, offset + weeks)}&weeks=${weeks}`}>{pick(lang, 'Période suivante', 'Next period')}</a>}
        </div>
      </Card>
      <Suspense key={`${from}:${to}`} fallback={<><Loading lang={lang} what={pick(lang, 'Calcul de la paie à partir de Clover…', 'Working out the pay from Clover…')} />{known && <KnownPay lang={lang} known={known} />}</>}>
        <PayPreview ctx={ctx} offset={offset} weeks={weeks} />
      </Suspense>
    </>
  );
}

/** Hours only, dated, and said to be the earlier reading: never a file or a total to pay from. */
function KnownPay({ lang, known }: { lang: 'fr' | 'en'; known: Known }) {
  const at = new Date(known.at).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <Card title={pick(lang, 'Heures à la dernière lecture', 'Hours at the last reading')} icon="clock" sub={pick(lang, `Dernière lecture à ${at}. Ce n’est pas le fichier de paie : attendez l’aperçu.`, `Last read at ${at}. This is not the payroll file: wait for the preview.`)}>
      <Bars rows={known.rows.slice(0, FOLD).map((x) => ({ label: markFirst(x.name), value: x.hours, shown: `${num(lang, x.hours)} h` }))} empty={pick(lang, 'Aucune heure à la dernière lecture.', 'No hours at the last reading.')} />
    </Card>
  );
}

async function PayPreview({ ctx, offset, weeks }: { ctx: PageCtx; offset: number; weeks: number }) {
  const { lang, merchantId } = ctx;
  const asked = Date.now();
  const r = await payroll(merchantId!, offset, weeks);
  if (!r.ok) {
    const known = lastPay(merchantId!, `${weekOf(localDate(), offset - (weeks - 1)).from}:${weekOf(localDate(), offset).to}`);
    return <><Retry lang={lang} at={nowAt(lang)} text={say(lang, r.error)} wait={pause(r.error)} />{known && <KnownPay lang={lang} known={known} />}</>;
  }
  const { from, to, lines } = r.data;
  const file = (format: string) => `/api/staff/export?week=${offset}&weeks=${weeks}&format=${format}`;
  const byPerson = new Map<string, { name: string; hours: number }>();
  for (const l of lines) { const x = byPerson.get(l.employeeId) ?? { name: l.name, hours: 0 }; x.hours += l.regularHours + l.overtimeHours; byPerson.set(l.employeeId, x); }
  rememberPay(merchantId!, `${from}:${to}`, [...byPerson.values()], [...byPerson.values()].reduce((t, x) => t + x.hours, 0), asked);
  return (
      <Card title={pick(lang, 'Aperçu', 'Preview')} icon="money" sub={pick(lang, 'Une ligne par employé et par semaine. Montants avant déductions, à vérifier. Rien n’est envoyé automatiquement.', 'One line per employee per week. Gross amounts, to check. Nothing is sent automatically.')}>
        <ExportButtons lang={lang} business={screenStamp(ctx.session)} csv={file('csv')} json={file('json')} />
        {lines.length === 0 ? <Empty icon="money">{pick(lang, 'Aucune heure sur la période. Choisissez « Période précédente ».', 'No hours in the period. Choose “Previous period”.')}</Empty> : (
          <><p className="muted small">{pick(lang, `${plain(lang, lines.length)} ligne(s), ${plain(lang, byPerson.size)} employé(s) : ${num(lang, lines.reduce((t, l) => t + l.regularHours, 0), 2)} h régulières et ${num(lang, lines.reduce((t, l) => t + l.overtimeHours, 0), 2)} h supplémentaires. Les fichiers contiennent toutes les lignes.`, `${plain(lang, lines.length)} line(s), ${plain(lang, byPerson.size)} employee(s): ${num(lang, lines.reduce((t, l) => t + l.regularHours, 0), 2)} regular h and ${num(lang, lines.reduce((t, l) => t + l.overtimeHours, 0), 2)} overtime h. The files contain every line.`)}</p><div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Rég.', 'Reg.')}</th><th className="right">{pick(lang, 'Sup.', 'OT')}</th><th className="right">{pick(lang, 'Brut', 'Gross')}</th></tr></thead>
            <tbody>{lines.slice(0, LONG).map((l) => <tr key={`${l.weekFrom}-${l.employeeId}`}><td style={{ overflowWrap: 'anywhere' }}>{l.name}<div className="muted small">{pick(lang, 'Semaine du', 'Week of')} {dayLabel(lang, l.weekFrom)}</div></td><td className="right">{num(lang, l.regularHours, 2)}</td><td className="right">{num(lang, l.overtimeHours, 2)}</td><td className="right">{l.grossPayCad === null ? '—' : money(Math.round(l.grossPayCad * 100), lang)}</td></tr>)}</tbody></table></div>{lines.length > LONG && <details><summary>{pick(lang, `Voir les ${lines.length - LONG} autres lignes`, `Show the other ${lines.length - LONG} lines`)}</summary><div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Employé', 'Employee')}</th><th className="right">{pick(lang, 'Rég.', 'Reg.')}</th><th className="right">{pick(lang, 'Sup.', 'OT')}</th><th className="right">{pick(lang, 'Brut', 'Gross')}</th></tr></thead>
            <tbody>{lines.slice(LONG).map((l) => <tr key={`${l.weekFrom}-${l.employeeId}`}><td style={{ overflowWrap: 'anywhere' }}>{l.name}<div className="muted small">{pick(lang, 'Semaine du', 'Week of')} {dayLabel(lang, l.weekFrom)}</div></td><td className="right">{num(lang, l.regularHours, 2)}</td><td className="right">{num(lang, l.overtimeHours, 2)}</td><td className="right">{l.grossPayCad === null ? '—' : money(Math.round(l.grossPayCad * 100), lang)}</td></tr>)}</tbody></table></div></details>}</>
        )}
      </Card>
  );
}

/** Long sections start closed (no script needed); short ones are shown as they are. */
/** Nothing is chosen for the person: a list left alone must not save on whoever comes first. */
const choose = (lang: 'fr' | 'en') => ({ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') });

/** « Camille Tremblay (#0002) » → « #0002 · Camille Tremblay » where a long label is cut at the end. */
const markFirst = (name: string) => name.replace(/^(.*) \((#\w+)\)$/, '$2 · $1');

/** Said on the screens that add hours up: the reports only read people still in Clover. */
const LEFT_OUT = (lang: 'fr' | 'en') => pick(lang, 'Les employés retirés de Clover ne sont pas comptés ici, même s’ils ont travaillé pendant la période. Vérifiez leurs heures dans Clover.', 'Employees removed from Clover are not counted here, even if they worked during the period. Check their hours in Clover.');

/** The merchant's clock now, to the second: tells one attempt from the next. */
const nowAt = (lang: 'fr' | 'en') => new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { timeZone: appTimeZone() });

/** Seconds before « Réessayer » after Clover refused for too many requests. */
const pause = (error: string) => (/429/.test(error) ? 30 : 0);

const FOLD = 20;
/** A list longer than this is folded on screen; counts and totals still cover everything. */
const LONG = 50;
function Fold({ when, label, children }: { when: boolean; label: string; children: React.ReactNode }) {
  return when ? <details><summary>{label}</summary>{children}</details> : <>{children}</>;
}

function ShiftTable({ lang, shifts }: { lang: 'fr' | 'en'; shifts: ShiftSales[] }) {
  const locale = lang === 'en' ? 'en-CA' : 'fr-CA';
  const hour = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <Card title={pick(lang, 'Quart par quart', 'Shift by shift')} icon="clock" sub={pick(lang, 'Ventes de tout le commerce encaissées pendant le quart, avant taxes. Des quarts qui se chevauchent partagent les mêmes ventes : ne les additionnez pas. Coût au taux de base.', 'The whole store’s sales collected during the shift, before tax. Overlapping shifts share the same sales: do not add them up. Cost at the base wage.')}>
      {shifts.length === 0 ? <Empty icon="clock">{pick(lang, 'Aucun quart cette semaine dans Clover. Les heures apparaissent quand vos employés pointent.', 'No shift this week in Clover. Hours show once your employees clock in.')}</Empty> : (
        <Fold when={shifts.length > FOLD} label={pick(lang, `Afficher les ${plain(lang, shifts.length)} quarts`, `Show all ${plain(lang, shifts.length)} shifts`)}>
        <div className="table-wrap"><table><thead><tr><th>{pick(lang, 'Quart', 'Shift')}</th><th className="right">{pick(lang, 'Heures', 'Hours')}</th><th className="right">{pick(lang, 'Coût', 'Cost')}</th><th className="right">{pick(lang, 'Ventes · %', 'Sales · %')}</th></tr></thead>
          <tbody>{shifts.map((s) => {
            const share = s.costCents !== null && s.salesCents ? Math.round((s.costCents / s.salesCents) * 1000) / 10 : null;
            return <tr key={`${s.employeeId}-${s.start}`}><td style={{ overflowWrap: 'anywhere' }}>{s.name}<div className="muted small">{dayLabel(lang, s.date)} · {hour(s.start)} → {s.open ? <Badge tone="ok">{pick(lang, 'En cours', 'Now')}</Badge> : hour(s.end)}</div>{s.together > 0 && <div className="muted small">{pick(lang, `+${s.together} en même temps`, `+${s.together} overlapping`)}</div>}</td><td className="right">{num(lang, s.hours, 2)}</td><td className="right">{s.costCents === null ? '—' : money(s.costCents, lang)}</td><td className="right">{s.salesCents === null ? '—' : money(s.salesCents, lang)}{share !== null && <div className="muted small">{num(lang, share)} %</div>}</td></tr>;
          })}</tbody></table></div>
        </Fold>
      )}
    </Card>
  );
}

/** A form with nobody to choose is a dead end: say where employees come from. */
function NoStaff({ lang }: { lang: 'fr' | 'en' }) {
  return <Empty icon="users">{pick(lang, 'Aucun employé dans Clover. Ajoutez-en dans Clover → Employés, puis revenez ici.', 'No employee in Clover. Add some in Clover → Employees, then come back.')}</Empty>;
}

async function Employees({ ctx, query }: { ctx: PageCtx; query?: Query }) {
  const { lang, merchantId } = ctx;
  const e = await employees(merchantId!);
  if (!e.ok) return <Retry lang={ctx.lang} at={nowAt(ctx.lang)} text={say(ctx.lang, e.error)} wait={pause(e.error)} />;
  const q = param(query, 'q');
  const found = e.list.filter((x) => matches(q, x.name, roleName(lang, x.role))).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return (
    <>
    {e.list.length > 0 && <ListTools lang={lang} path="/app/employees" q={q} placeholder={pick(lang, 'Nom ou rôle', 'Name or role')} found={found.length} total={e.list.length} />}
    <Card title={pick(lang, 'Employés dans Clover', 'Employees in Clover')} icon="users" right={<Badge>{plain(lang, e.list.length)}</Badge>} sub={pick(lang, 'Pour ajouter ou retirer un employé : Clover → Employés.', 'To add or remove an employee: Clover → Employees.')}>
      {e.list.length === 0 ? <Empty icon="users">{pick(lang, 'Aucun employé dans Clover.', 'No employee in Clover.')}</Empty> : found.length === 0 ? <Empty icon="users">{pick(lang, 'Aucun résultat.', 'No result.')}</Empty> : (
        <><ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{found.slice(0, LONG).map((x) => <li key={x.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ flex: '1 1 150px', minWidth: 0 , overflowWrap: 'anywhere' }}><a href={`/app/employees?id=${encodeURIComponent(x.id)}`}>{x.name}</a><div className="muted small">{roleName(lang, x.role)}</div></div>
          {ctx.can('staff.wages') && <div style={{ marginLeft: 'auto' }}>{x.wageCents === null ? <span className="muted">{pick(lang, 'Taux non entré', 'No wage entered')}</span> : `${money(x.wageCents, lang)}/h`}</div>}
        </li>)}</ul>{found.length > LONG && <details><summary style={{ padding: '12px 0', cursor: 'pointer' }}>{pick(lang, `Voir les ${found.length - LONG} autres employés`, `Show the other ${found.length - LONG} employees`)}</summary><ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{found.slice(LONG).map((x) => <li key={x.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,.08)' }}>
          <div style={{ flex: '1 1 150px', minWidth: 0 , overflowWrap: 'anywhere' }}><a href={`/app/employees?id=${encodeURIComponent(x.id)}`}>{x.name}</a><div className="muted small">{roleName(lang, x.role)}</div></div>
          {ctx.can('staff.wages') && <div style={{ marginLeft: 'auto' }}>{x.wageCents === null ? <span className="muted">{pick(lang, 'Taux non entré', 'No wage entered')}</span> : `${money(x.wageCents, lang)}/h`}</div>}
        </li>)}</ul></details>}</>
      )}
    </Card>
    {tierAtLeast(ctx.tier, 'premium') && ctx.can('staff.schedule') && <PositionsCard merchantId={merchantId!} lang={lang} stamp={screenStamp(ctx.session)} people={e.list.map((x) => ({ id: x.id, name: x.name }))} />}
    </>
  );
}

async function Wages({ ctx }: { ctx: PageCtx }) {
  const { lang, merchantId } = ctx;
  const e = await employees(merchantId!);
  if (!e.ok) return <Retry lang={ctx.lang} at={nowAt(ctx.lang)} text={say(ctx.lang, e.error)} wait={pause(e.error)} />;
  const missing = e.list.filter((x) => x.wageCents === null).length;
  return (
    <>
      {missing > 0 && <Banner tone="warn">{pick(lang, `${missing} employé(s) sans taux : leur coût ne compte pas encore.`, `${missing} employee(s) without a wage: their cost does not count yet.`)}</Banner>}
      <Card title={pick(lang, 'Changer un taux', 'Change a wage')} icon="money" sub={pick(lang, 'Gardé dans ST4FF seulement ; vu par les rôles autorisés.', 'Kept in ST4FF only; seen by the allowed roles.')}>
        {e.list.length === 0 ? <NoStaff lang={lang} /> : <BoundNotice lang={lang} rules={{ wageCents: { kind: 'number', min: 0, max: 500 } }}><ApiForm action="/api/staff/wages" extra={{ forMerchant: screenStamp(ctx.session) }} method="PUT" fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [choose(lang), ...e.list.map((s) => ({ value: s.id, label: `${optionNames(e.list.map((x) => x.name)).name(s.name)}${s.wageCents !== null ? ` (${money(s.wageCents, lang)})` : ''}` }))] },
          { name: 'wageCents', label: pick(lang, 'Taux ($/h)', 'Wage ($/h)'), type: 'money', required: true },
        ]} submit={pick(lang, 'Enregistrer', 'Save')}  lang={lang} result={pick(lang, 'Taux enregistré pour {name} : {wageCents|money} l’heure.', 'Wage saved for {name}: {wageCents|money} an hour.')} /></BoundNotice>}
      </Card>
    </>
  );
}

async function Schedule({ ctx, offset, query }: { ctx: PageCtx; offset: number; query?: Query }) {
  const { lang, merchantId } = ctx;
  const w = weekOf(localDate(), offset);
  const [e, list, leave, availability, requests] = await Promise.all([employees(merchantId!), listPlanned(merchantId!, w.from, w.to), listLeave(merchantId!), listAvailability(merchantId!), listRequests(merchantId!)]);
  // Asked for and not answered: only whoever can answer sees it.
  const waiting = ctx.can('staff.schedule') ? waitingOn(requests, w.from, w.to) : [];
  const asked = (id: string, date: string) => waitingOn(waiting, date, date, id).length > 0;
  const names = new Map((e.ok ? e.list : []).map((x) => [x.id, x.name]));
  const named = optionNames(names.values());
  const all = list.filter((p) => p.date >= w.from && p.date <= w.to).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(merchantId!) : { list: [], home: {} };
  const here = chosen(where, param(query, 'location'))?.id ?? '';
  const week = here ? all.filter((p) => placeOf(where, p) === here) : all;
  const q = param(query, 'q');
  const found = week.filter((p) => matches(q, names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)));
  const rules = await getRules(merchantId!);
  const hoursOf = new Map<string, number>();
  for (const p of week) hoursOf.set(p.employeeId, (hoursOf.get(p.employeeId) ?? 0) + plannedLength(p));
  const over = [...hoursOf].filter(([, h]) => h > rules.weekHours);
  // A reminder only, from the threshold set with the alerts: nothing is blocked and no rule is applied to pay.
  const noBreak = week.filter((p) => !p.pause && plannedLength(p) > rules.breakAfterHours);
  const weekDays = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${w.from}T12:00:00Z`) + i * 86400_000).toISOString().slice(0, 10));
  const marks: Record<string, string> = {};
  // With one location chosen: the people who belong there, and anyone with a shift there this week.
  const team = (e.ok ? e.list : []).filter((x) => !here || where.home[x.id] === here || week.some((p) => p.employeeId === x.id));
  for (const x of team) for (const d of weekDays) {
    if (onLeave(leave, x.id, d)) marks[`${x.id}|${d}`] = pick(lang, 'Congé', 'Time off');
    else if (asked(x.id, d)) marks[`${x.id}|${d}`] = pick(lang, 'Congé demandé', 'Time off asked');
    else if (availability.get(x.id)?.[(new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7]?.on === false) marks[`${x.id}|${d}`] = pick(lang, 'Pas disponible', 'Not available');
  }
  return (
    <>
      {!e.ok && <RosterDown lang={lang} error={e.error} />}
      <WeekNav lang={lang} offset={offset} from={w.from} to={w.to} path="/app/schedule" ahead={WEEKS_AHEAD} />
      <PlaceTabs lang={lang} list={where.list} current={here} path="/app/schedule" keep={offset ? { week: String(offset) } : {}} />
      {week.length > 0 && <ListTools lang={lang} path="/app/schedule" keep={offset ? { week: String(offset) } : {}} q={q} placeholder={pick(lang, 'Nom de l’employé', 'Employee name')} found={found.length} total={week.length} />}
      {week.length > 0 && <PrintButton label={pick(lang, 'Imprimer l’horaire', 'Print the schedule')} />}
      {waiting.length > 0 && <Banner tone="warn">{pick(lang, `${plain(lang, waiting.length)} demande(s) de congé sans réponse cette semaine : `, `${plain(lang, waiting.length)} time off request(s) not answered this week: `)}{waiting.slice(0, 5).map((r) => `${names.get(r.employeeId) ?? missingName(lang, r.employeeId, e.ok)} (${dayLabel(lang, r.from)}${r.to === r.from ? '' : ` → ${dayLabel(lang, r.to)}`})`).join(', ')}{waiting.length > 5 ? '…' : ''}. <a href="/app/requests">{pick(lang, 'Répondre', 'Answer')}</a></Banner>}
      <Card title={pick(lang, 'Quarts prévus', 'Planned shifts')} icon="calendar" right={<Badge>{num(lang, found.reduce((s, p) => s + plannedLength(p), 0))} h</Badge>} sub={`${dayLabel(lang, w.from)} → ${dayLabel(lang, w.to)}`}>
        {week.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun quart prévu cette semaine. Ajoutez-en un ci-dessous, ou copiez la semaine précédente.', 'No shift planned this week. Add one below, or copy the previous week.')}</Empty> : found.length === 0 ? <Empty icon="calendar">{pick(lang, 'Aucun résultat.', 'No result.')}</Empty> : found.length <= LONG ? <div className="table-wrap"><table><tbody>{found.map((p) => <tr key={p.id}><td style={{ overflowWrap: 'anywhere' }}>{names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}{p.draft && <> <Badge tone="warn">{pick(lang, 'Brouillon', 'Draft')}</Badge></>}{p.note && <div className="muted small">{pick(lang, 'Note : ', 'Note: ')}{p.note}</div>}{outside(availability.get(p.employeeId), p) && <> <Badge tone="warn">{pick(lang, 'Hors disponibilité', 'Outside availability')}</Badge></>}{asked(p.employeeId, p.date) && <> <Badge tone="warn">{pick(lang, 'Congé demandé', 'Time off asked')}</Badge></>}{onLeave(leave, p.employeeId, p.date) && <> <Badge tone="stop">{pick(lang, 'En congé', 'Time off')}</Badge></>}<div className="muted small">{dayLabel(lang, p.date)} · {p.start} → {p.end} · {num(lang, plannedLength(p))}&nbsp;h</div></td><td className="right"><RemoveButton screen={screenStamp(ctx.session)} lang={lang} done="quart" url={`/api/staff/schedule?id=${p.id}`} label={pick(lang, 'Retirer', 'Remove')} who={p.employeeId} confirm={pick(lang, `Retirer le quart de ${names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}, ${dayLabel(lang, p.date)}, ${p.start} à ${p.end} ?`, `Remove ${names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}’s shift, ${dayLabel(lang, p.date)}, ${p.start} to ${p.end}?`)} /></td></tr>)}</tbody></table></div> : (
          <>{[...new Set(found.map((p) => p.date))].map((date) => { const day = found.filter((p) => p.date === date); return (
            <details key={date}><summary style={{ padding: '12px 0', cursor: 'pointer' }}>{pick(lang, `${dayLabel(lang, date)} : ${plain(lang, day.length)} quart(s), ${num(lang, day.reduce((t, p) => t + plannedLength(p), 0))} h`, `${dayLabel(lang, date)}: ${plain(lang, day.length)} shift(s), ${num(lang, day.reduce((t, p) => t + plannedLength(p), 0))} h`)}</summary>
              <div className="table-wrap"><table><tbody>{day.map((p) => <tr key={p.id}><td style={{ overflowWrap: 'anywhere' }}>{names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}{p.draft && <> <Badge tone="warn">{pick(lang, 'Brouillon', 'Draft')}</Badge></>}{p.note && <div className="muted small">{pick(lang, 'Note : ', 'Note: ')}{p.note}</div>}{outside(availability.get(p.employeeId), p) && <> <Badge tone="warn">{pick(lang, 'Hors disponibilité', 'Outside availability')}</Badge></>}{asked(p.employeeId, p.date) && <> <Badge tone="warn">{pick(lang, 'Congé demandé', 'Time off asked')}</Badge></>}{onLeave(leave, p.employeeId, p.date) && <> <Badge tone="stop">{pick(lang, 'En congé', 'Time off')}</Badge></>}<div className="muted small">{dayLabel(lang, p.date)} · {p.start} → {p.end} · {num(lang, plannedLength(p))}&nbsp;h</div></td><td className="right"><RemoveButton screen={screenStamp(ctx.session)} lang={lang} done="quart" url={`/api/staff/schedule?id=${p.id}`} label={pick(lang, 'Retirer', 'Remove')} who={p.employeeId} confirm={pick(lang, `Retirer le quart de ${names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}, ${dayLabel(lang, p.date)}, ${p.start} à ${p.end} ?`, `Remove ${names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)}’s shift, ${dayLabel(lang, p.date)}, ${p.start} to ${p.end}?`)} /></td></tr>)}</tbody></table></div>
            </details>); })}</>
        )}
      </Card>
      <div className="no-print">
      <Card title={pick(lang, 'Copier la semaine précédente', 'Copy the previous week')} icon="repeat" sub={pick(lang, `Semaine visée : ${dayLabel(lang, w.from)} · les quarts identiques ne sont pas doublés.`, `Target week: ${dayLabel(lang, w.from)} · identical shifts are not doubled.`)}>
        <ApiForm action="/api/staff/schedule" fields={[]} extra={{ forMerchant: screenStamp(ctx.session), copyWeek: offset }} submit={pick(lang, 'Copier', 'Copy')} result={pick(lang, '{added} quart(s) copié(s), {skipped} ignoré(s), {onLeave} pendant un congé.', '{added} shift(s) copied, {skipped} skipped, {onLeave} during time off.')} lang={lang} />
      </Card>
      <ShiftNotes hours={await reminderHours(merchantId!)} lang={lang} stamp={screenStamp(ctx.session)} shifts={week.map((p) => ({ id: p.id, label: named.line(names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok), `${dayLabel(lang, p.date)} ${p.start}`), note: p.note }))} />
      {noBreak.length > 0 && <Banner tone="warn">{pick(lang, `${plain(lang, noBreak.length)} quart(s) de plus de ${plain(lang, rules.breakAfterHours)} h sans pause planifiée : `, `${plain(lang, noBreak.length)} shift(s) over ${plain(lang, rules.breakAfterHours)} h with no planned break: `)}{noBreak.slice(0, 5).map((p) => `${names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok)} (${dayLabel(lang, p.date)})`).join(', ')}{noBreak.length > 5 ? '…' : ''}. {pick(lang, 'Repère à vérifier, pas un avis juridique.', 'A reference to check, not legal advice.')}</Banner>}
      {over.length > 0 && <Banner tone="warn">{pick(lang, `Plus de ${plain(lang, rules.weekHours)} h prévues cette semaine (seuil réglé aux alertes) : `, `More than ${plain(lang, rules.weekHours)} h planned this week (threshold set in alerts): `)}{over.map(([id, h]) => `${names.get(id) ?? missingName(lang, id, e.ok)} (${num(lang, h)} h)`).join(', ')}.</Banner>}
      <Card title={pick(lang, 'Tableau de la semaine', 'Week board')} icon="calendar" sub={pick(lang, 'Glissez un quart vers un autre jour ou une autre personne, ou touchez « Déplacer ».', 'Drag a shift to another day or person, or tap “Move”.')}>
        <ScheduleBoard lang={lang} screen={screenStamp(ctx.session)} days={weekDays.map((d) => ({ date: d, label: dayLabel(lang, d) }))} people={[...team.map((x) => ({ id: x.id, name: x.name })), ...[...new Set(week.map((p) => p.employeeId))].filter((id) => !names.has(id)).map((id) => ({ id, name: missingName(lang, id, e.ok), gone: true }))]} shifts={week.map((p) => ({ id: p.id, employeeId: p.employeeId, date: p.date, start: p.start, end: p.end }))} marks={marks} />
      </Card>
      {ctx.can('staff.wages') && <Forecast merchantId={merchantId!} lang={lang} shifts={week} place={chosen(where, here)?.name} stamp={screenStamp(ctx.session)} />}
      <PublishCard lang={lang} stamp={screenStamp(ctx.session)} manual={await manualPublish(merchantId!)} week={w.from} drafts={all.filter((p) => p.draft).length} />
      <ShiftPlace lang={lang} stamp={screenStamp(ctx.session)} list={where.list} shifts={all.map((p) => ({ id: p.id, label: `${named.line(names.get(p.employeeId) ?? missingName(lang, p.employeeId, e.ok), `${dayLabel(lang, p.date)} ${p.start}`)}${chosen(where, placeOf(where, p)) ? ` · ${chosen(where, placeOf(where, p))!.name}` : ''}` }))} />
      <WeekTemplates ctx={ctx} offset={offset} positions={(await positions(merchantId!)).list} places={where.list} roles={[...new Set(team.map((x) => x.role ?? '').filter(Boolean))].map((r): [string, string] => [r, roleName(lang, r)])} />
      <Card title={pick(lang, 'Planifier un quart', 'Plan a shift')} icon="plus">
        {e.ok && e.list.length === 0 ? <NoStaff lang={lang} /> : <BoundNotice lang={lang} rules={{ date: { kind: 'since', days: 31 }, start: { kind: 'time' }, end: { kind: 'shiftEnd', start: 'start', maxHours: 16 } }}><ApiForm action="/api/staff/schedule" extra={{ forMerchant: screenStamp(ctx.session) }} fields={[
          { name: 'employeeId', label: pick(lang, 'Employé', 'Employee'), type: 'select', options: [choose(lang), ...(e.ok ? e.list : []).map((s) => ({ value: s.id, label: optionNames((e.ok ? e.list : []).map((x) => x.name)).name(s.name) }))] },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'start', label: pick(lang, 'Début (HH:MM)', 'Start (HH:MM)'), required: true, placeholder: '11:00' },
          { name: 'end', label: pick(lang, 'Fin (HH:MM)', 'End (HH:MM)'), required: true, placeholder: '19:00' },
        ]} submit={pick(lang, 'Ajouter', 'Add')} lang={lang} result={pick(lang, '{onLeave?Quart ajouté pour {name}. Attention : cet employé est en congé ce jour-là.|Quart ajouté pour {name}.}{askedOff? Attention : un congé demandé ce jour-là attend une réponse.|}{outside? Attention : hors des disponibilités indiquées.|}{far? Vérifiez l’année : le {planned.date} est dans plus d’un an et n’est pas affiché ici.|}', '{onLeave?Shift added for {name}. Warning: this employee is off that day.|Shift added for {name}.}{askedOff? Warning: time off asked for that day is waiting for an answer.|}{outside? Warning: outside their stated availability.|}{far? Check the year: {planned.date} is more than a year ahead and is not shown here.|}')} /></BoundNotice>}
      </Card>
      </div>
    </>
  );
}
