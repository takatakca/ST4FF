// The time clock: one's own arrival, break and departure; for a manager, who is there, the gap with the plan and
// corrections.
import { RosterDown } from './RosterDown';
import { ServerCheck } from './ServerCheck';
import { BoundNotice } from './BoundNotice';
import { CutNotice } from './CutNotice';
import { optionNames } from '@/lib/domain/option-name';
import { tierAtLeast } from '@/lib/app';
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Banner, Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick, type Lang } from '@/lib/core/i18n';
import { appTimeZone, localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { dayLabel, duration, missingName, plain } from '@/lib/domain/format';
import { screenStamp } from '@/lib/domain/same-business';
import { employees, listPlanned, weekOf, type Planned } from '@/lib/domain/staff';
import { published } from '@/lib/domain/publish';
import { NO_PLACES, placeName, places } from '@/lib/domain/places';
import { nearThreshold } from '@/lib/domain/targets';
import { getRules } from '@/lib/domain/rules';
import { ShiftNotify } from './ShiftNotify';
import { approvalStamp, listApprovals } from '@/lib/domain/early-approval';
import { ApprovalWatch } from './ApprovalWatch';
import { num } from '@/lib/domain/format';
import { clockRules } from '@/lib/domain/clock-rules';
import { pauseGap } from '@/lib/domain/planned-pause';
import { reminderHours, soon } from '@/lib/domain/reminders';
import { breakMinutes, gap, listPunches, onBreak, presentMinutes, startsAt, closeForgotten, tooEarly, dayBefore, endsAt, type Punch } from '@/lib/domain/timeclock';

const row = { display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0' } as const;
const big = { minHeight: 64, fontSize: 20, flex: '1 1 140px' } as const;

export async function TimeClock({ ctx, day }: { ctx: PageCtx; day?: string }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  // Locations are a VIP function: the person is told where each shift is.
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(mid) : NO_PLACES;
  const manager = ctx.can('staff.schedule');
  const now = Date.now();
  const today = localDate(now);
  const shown = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) && day <= today ? day : today;
  const move = (k: number) => new Date(Date.parse(`${shown}T12:00:00Z`) + k * 86400_000).toISOString().slice(0, 10);
  await closeForgotten(mid, now);
  const [rules, early] = await Promise.all([clockRules(mid), me ? tooEarly(mid, me, now) : null]);
  const [punches, planned, roster] = await Promise.all([listPunches(mid), listPlanned(mid, dayBefore(shown < today ? shown : today), move(8) > today ? move(8) : today), manager ? employees(mid) : null]);
  const names = new Map((roster?.ok ? roster.list : []).map((e) => [e.id, e.name]));
  const named = optionNames(names.values());
  const name = (id: string) => names.get(id) ?? missingName(lang, id, !roster || roster.ok);
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
    // In the dropdown, English uses the 24-hour clock like the shifts do: « 08:00 a.m. → 04:00 p.m. » does not fit a phone.
  const short = (at: number) => (lang === 'en' ? new Date(at).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: appTimeZone() }) : time(at));
  const open = punches.filter((p) => p.employeeId === me && p.out === null).pop();
  // Today's, the open one, and one that started yesterday and ended today.
  const mine = punches.filter((p) => p.employeeId === me && (p.date === today || p.out === null || localDate(p.out) === today));
  // One's own shifts: drafts are not shown before publication.
  const myNext = soon(published(planned).filter((s) => s.employeeId === me && !punches.some((p) => p.employeeId === me && p.out === null)), await reminderHours(mid), now)[0];
  const pauseLine = (s: Planned, punch: Punch | undefined) => {
    const g = pauseGap(s, punch, now);
    if (!g) return null;
  return (
      <div className={g.missed ? 'small' : 'muted small'}>
        {pick(lang, 'Pause prévue', 'Planned break')} {g.planned.from} ({g.planned.minutes} min)
        {g.startedAt !== null && ` · ${pick(lang, 'prise à', 'taken at')} ${time(g.startedAt)}, ${duration(lang, g.taken)}`}
        {g.late !== null && Math.abs(g.late) > 0 && ` (${duration(lang, Math.abs(g.late))} ${g.late > 0 ? pick(lang, 'après', 'after') : pick(lang, 'avant', 'before')})`}
        {g.missed && <> <Badge tone="warn">{pick(lang, 'Aucune pause pointée', 'No break punched')}</Badge></>}
      </div>
    );
  };
  const threshold = manager ? (await getRules(mid)).weekHours : 0;
  const week = weekOf(today);
  const near = manager ? nearThreshold(week, await listPlanned(mid, week.from, week.to), punches, threshold, now) : [];
  // A draft is not a commitment: no punch is compared with it, and nobody is « missing » from it.
  const shown_ = published(planned);
  const shiftOf = (p: Punch) => gap(p, shown_)?.shift;
  // Including the shift under way when it started yesterday evening.
  const coming = published(planned).filter((s) => s.employeeId === me && (s.date >= today || endsAt(s) > now)).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`)).slice(0, 3);
  const dayPunches = punches.filter((p) => p.date === shown);
  const absent = published(planned).filter((s) => s.date === shown && startsAt(s) < now && !punches.some((p) => p.employeeId === s.employeeId && (gap(p, shown_)?.shift.date ?? p.date) === shown));
  const press = (what: 'in' | 'break' | 'resume' | 'out', label: string, confirm?: string) =>
    <RemoveButton screen={stamp} lang={lang} method="POST" done={`clock_${what}`} url={`/api/staff/clock?do=${what}`} label={label} confirm={confirm} />;
  const ask = <RemoveButton screen={stamp} lang={lang} method="POST" done="demandeHative" url="/api/staff/clock/approval" label={pick(lang, 'Demander l’approbation', 'Ask for approval')} />;
  const waiting = manager ? (await listApprovals(mid, today)).filter((a) => a.state === 'asked') : [];
  const rulesText = [
    rules.early === 'block' ? pick(lang, `Arrivée permise au plus tôt ${rules.tolerance} min avant le quart.`, `You can clock in ${rules.tolerance} min before the shift at the earliest.`) : rules.early === 'warn' ? pick(lang, `Un avertissement s’affiche plus de ${rules.tolerance} min avant le quart.`, `A warning shows more than ${rules.tolerance} min before the shift.`) : '',
    rules.maxHours ? pick(lang, `Un pointage oublié est fermé après ${plain(lang, rules.maxHours)} h.`, `A forgotten punch is closed after ${plain(lang, rules.maxHours)} h.`) : '',
    rules.closeAt ? pick(lang, `Il est fermé au plus tard ${rules.closeMargin} min après la fermeture (${rules.closeAt}).`, `It is closed at the latest ${rules.closeMargin} min after closing time (${rules.closeAt}).`) : '',
    rules.afterEnd ? pick(lang, `Il est aussi fermé ${rules.afterEnd} min après la fin du quart prévu.`, `It is also closed ${rules.afterEnd} min after the planned shift ends.`) : '',
  ].filter(Boolean).join(' ');

  const gapText = (p: Punch) => {
    const g = gap(p, shown_);
    if (!g) return pick(lang, 'Aucun quart prévu ce jour-là.', 'No shift planned that day.');
    const side = (m: number, fr: string, en: string) => (m === 0 ? pick(lang, `${fr} à l’heure prévue`, `${en} on time`) : pick(lang, `${fr} ${duration(lang, Math.abs(m))} ${m > 0 ? 'après' : 'avant'} l’heure prévue`, `${en} ${duration(lang, Math.abs(m))} ${m > 0 ? 'after' : 'before'} the planned time`));
    return `${pick(lang, 'Prévu', 'Planned')} ${g.shift.start} → ${g.shift.end} · ${side(g.start, 'arrivée', 'arrived')}${g.end === null ? '' : ` · ${side(g.end, 'départ', 'left')}`}`;
  };
  const line = (p: Punch) => (
    <>
      <div>{time(p.in)} → {p.out === null ? <Badge tone={onBreak(p) ? 'warn' : 'ok'}>{onBreak(p) ? pick(lang, 'En pause', 'On break') : pick(lang, 'Présent', 'In')}</Badge> : time(p.out)}</div>
      {manager && p.device && <div className="muted small">{pick(lang, 'Pointé avec : ', 'Clocked in with: ')}{p.device === 'phone' ? pick(lang, 'téléphone', 'phone') : p.device === 'tablet' ? pick(lang, 'tablette', 'tablet') : pick(lang, 'ordinateur', 'computer')}</div>}
      <div className="muted small">{pick(lang, 'Présence', 'Present')} {duration(lang, presentMinutes(p, now))}{breakMinutes(p, now) > 0 ? ` · ${pick(lang, 'dont pause', 'including break')} ${duration(lang, breakMinutes(p, now))}` : ''}</div>
      <div className="muted small">{gapText(p)}</div>
      {shiftOf(p) && pauseLine(shiftOf(p)!, p)}
      {p.auto ? <div><Badge tone="stop">{pick(lang, 'Départ automatique : heure à vérifier', 'Automatic clock-out: check the time')}</Badge></div>
        : p.history.length > 0 && <div className="muted small">{pick(lang, 'Corrigé par', 'Corrected by')} {p.history[p.history.length - 1].by}</div>}
    </>
  );
  return (
    <>
      {roster && !roster.ok && <RosterDown lang={lang} error={roster.error} />}
      <Banner tone="info">{pick(lang, 'Pointages tenus par ST4FF. Les heures, les coûts et l’export de paie restent calculés à partir des pointages de Clover.', 'Punches kept by ST4FF. Hours, costs and the payroll export are still worked out from Clover clock-ins.')}</Banner>
      {/* Watched while an answer is awaited, and by managers while early arrivals are blocked. */}
      {(early?.asked === 'asked' || (manager && rules.early === 'block')) && <ApprovalWatch stamp={await approvalStamp(mid, me ?? '', manager)} />}
      {myNext && <Banner tone="warn">{pick(lang, `Rappel : votre quart commence dans ${duration(lang, myNext.minutes)} (${dayLabel(lang, myNext.shift.date)}, ${myNext.shift.start}).`, `Reminder: your shift starts in ${duration(lang, myNext.minutes)} (${dayLabel(lang, myNext.shift.date)}, ${myNext.shift.start}).`)}</Banner>}
      {myNext && <ShiftNotify lang={lang} shiftId={myNext.shift.id} text={pick(lang, `Votre quart commence à ${myNext.shift.start}.`, `Your shift starts at ${myNext.shift.start}.`)} />}
      {near.length > 0 && <Banner tone="warn">{pick(lang, `Heures supplémentaires à prévenir (seuil ${plain(lang, threshold)} h, pointé + quarts à venir) : `, `Overtime to head off (threshold ${plain(lang, threshold)} h, punched + shifts to come): `)}{near.slice(0, 6).map((r) => `${name(r.employeeId)} (${num(lang, r.done)} + ${num(lang, r.coming)} h)`).join(', ')}.</Banner>}
      <Card title={pick(lang, 'Mon pointage', 'My clock')} icon="clock" sub={!open ? pick(lang, 'Vous n’êtes pas pointé.', 'You are not clocked in.') : onBreak(open) ? pick(lang, 'En pause.', 'On a break.') : pick(lang, `Pointé depuis ${time(open.in)}.`, `Clocked in since ${time(open.in)}.`)}>
        {rulesText && <p className="muted small">{rulesText}</p>}
        {!open && early?.blocked && (early.asked === 'asked' ? <p className="banner banner-info" role="status">{pick(lang, 'Demande envoyée : attendez la réponse d’un gérant.', 'Request sent: wait for a manager’s answer.')}</p>
          : early.asked === 'refused' ? <p className="banner banner-warn">{pick(lang, 'Arrivée hâtive refusée pour ce quart.', 'Early arrival refused for this shift.')}</p>
            : <p>{ask}</p>)}
        {!open && early && <p className="banner banner-warn">{early.blocked
          ? pick(lang, `Trop tôt : votre quart commence à ${early.start}. Si vous travaillez déjà, demandez à un gérant d’inscrire votre arrivée.`, `Too early: your shift starts at ${early.start}. If you are already working, ask a manager to record your arrival.`)
          : pick(lang, `Vous êtes ${duration(lang, early.minutes)} avant votre quart de ${early.start}.`, `You are ${duration(lang, early.minutes)} ahead of your ${early.start} shift.`)}</p>}
        {me ? (
          <div className="row" style={{ gap: 12 }}>
            {!open && !early?.blocked && <span style={big}>{press('in', pick(lang, 'Pointer mon arrivée', 'Clock in'), early ? pick(lang, `Votre quart commence à ${early.start}. Pointer quand même ?`, `Your shift starts at ${early.start}. Clock in anyway?`) : undefined)}</span>}
            {open && !onBreak(open) && <span style={big}>{press('break', pick(lang, 'Commencer une pause', 'Start a break'))}</span>}
            {open && onBreak(open) && <span style={big}>{press('resume', pick(lang, 'Terminer la pause', 'End the break'))}</span>}
            {open && <span style={big}>{press('out', pick(lang, 'Pointer mon départ', 'Clock out'))}</span>}
          </div>
        ) : <p className="muted">{pick(lang, 'Clover n’a pas dit quel employé vous êtes : ouvrez l’application depuis Clover.', 'Clover did not say which employee you are: open the app from Clover.')}</p>}
        {mine.map((p) => <div key={p.id} style={{ padding: '10px 0' }}>{line(p)}</div>)}
        {coming.length > 0 && <><h3 style={{ marginBottom: 4 }}>{pick(lang, 'Mes prochains quarts', 'My next shifts')}</h3>
          {coming.map((s) => <div key={s.id} style={{ padding: '6px 0' }}>{dayLabel(lang, s.date)} · {s.start} → {s.end}{placeName(where, s) && ` · ${placeName(where, s)}`}{pauseLine(s, undefined)}{s.note && <div className="banner banner-info" style={{ marginTop: 4 }}>{pick(lang, 'Note : ', 'Note: ')}{s.note}</div>}</div>)}</>}
      </Card>
      {manager && waiting.length > 0 && (
        <Card title={pick(lang, 'Arrivées hâtives à approuver', 'Early arrivals to approve')} icon="check" right={<Badge>{plain(lang, waiting.length)}</Badge>}>
          {waiting.map((a) => (
            <div key={a.id} style={row}><div><strong>{name(a.employeeId)}</strong><div className="muted small">{dayLabel(lang, a.date)} · {pick(lang, 'quart de', 'shift at')} {a.start}</div></div>
              <div className="row">
                <RemoveButton screen={stamp} lang={lang} method="POST" done="hativeOk" check={{ url: `/api/staff/clock/approval?id=${a.id}`, gone: 'hativeDeja' }} url={`/api/staff/clock/approval?id=${a.id}&approve=1`} label={pick(lang, 'Permettre', 'Allow')} />
                <RemoveButton screen={stamp} lang={lang} method="POST" done="hativeNon" check={{ url: `/api/staff/clock/approval?id=${a.id}`, gone: 'hativeDeja' }} url={`/api/staff/clock/approval?id=${a.id}&approve=0`} label={pick(lang, 'Refuser', 'Refuse')} />
              </div></div>
          ))}
        </Card>
      )}
      {manager && (
        <Card title={pick(lang, `Pointages du ${dayLabel(lang, shown)}`, `Punches of ${dayLabel(lang, shown)}`)} icon="users" right={<Badge>{dayPunches.filter((p) => p.out === null).length} {pick(lang, 'présent(s)', 'in')}</Badge>}>
          <div className="row no-print"><a className="btn ghost" href={`/app/clock?day=${move(-1)}`}>{pick(lang, 'Jour précédent', 'Previous day')}</a>{shown < today && <a className="btn ghost" href={`/app/clock?day=${move(1)}`}>{pick(lang, 'Jour suivant', 'Next day')}</a>}</div>
          {dayPunches.length === 0 && absent.length === 0 && <Empty icon="clock">{pick(lang, 'Aucun pointage ce jour-là.', 'No punch that day.')}</Empty>}
          {dayPunches.map((p) => <div key={p.id} style={{ padding: '10px 0' }}><strong>{name(p.employeeId)}</strong>{line(p)}</div>)}
          {absent.map((s) => <div key={s.id} style={row}><div><strong>{name(s.employeeId)}</strong><div className="muted small">{pick(lang, 'Prévu', 'Planned')} {s.start} → {s.end}</div></div><Badge tone="warn">{pick(lang, 'Pas de pointage', 'No punch')}</Badge></div>)}
        </Card>
      )}
      {manager && (
        <Card title={pick(lang, 'Règles de la pointeuse', 'Time clock rules')} icon="shield" sub={pick(lang, 'Désactivées au départ. Elles touchent seulement les pointages de ST4FF. Un départ automatique est à vérifier par un gérant.', 'Off to start with. They only concern ST4FF punches. An automatic clock-out is for a manager to check.')}>
          <BoundNotice lang={lang} rules={{ tolerance: { kind: 'number', min: 0, max: 120, int: true }, maxHours: { kind: 'number', min: 0, max: 24, int: true }, closeAt: { kind: 'time' }, closeMargin: { kind: 'number', min: 0, max: 240, int: true }, afterEnd: { kind: 'number', min: 0, max: 240, int: true } }}><ApiForm action="/api/staff/clock/rules" lang={lang} extra={{ forMerchant: stamp, whole: 1 }} fields={[
            { name: 'early', label: pick(lang, 'Arrivées hâtives', 'Early arrivals'), type: 'select', defaultValue: rules.early, options: [{ value: 'off', label: pick(lang, 'Ne rien faire', 'Do nothing') }, { value: 'warn', label: pick(lang, 'Avertir', 'Warn') }, { value: 'block', label: pick(lang, 'Bloquer', 'Block') }] },
            { name: 'tolerance', label: pick(lang, 'Tolérance (minutes)', 'Tolerance (minutes)'), defaultValue: String(rules.tolerance) },
            { name: 'maxHours', label: pick(lang, 'Fermer après (heures, 0 : jamais)', 'Close after (hours, 0: never)'), defaultValue: String(rules.maxHours) },
            { name: 'closeAt', label: pick(lang, 'Heure de fermeture (HH:MM, vide : non)', 'Closing time (HH:MM, empty: none)'), placeholder: '23:00', defaultValue: rules.closeAt },
            { name: 'closeMargin', label: pick(lang, 'Marge après la fermeture (minutes)', 'Margin after closing (minutes)'), defaultValue: String(rules.closeMargin) },
            { name: 'afterEnd', label: pick(lang, 'Ou après la fin du quart (minutes, 0 : non)', 'Or after the shift ends (minutes, 0: no)'), defaultValue: String(rules.afterEnd) },
          ]} submit={pick(lang, 'Enregistrer les règles', 'Save the rules')} done={pick(lang, 'Règles enregistrées.', 'Rules saved.')} /></BoundNotice>
        </Card>
      )}
      {manager && (
        <Card title={pick(lang, 'Corriger ou ajouter un pointage', 'Correct or add a punch')} icon="repeat" sub={pick(lang, 'L’ancienne valeur et votre nom sont gardés. Une fin avant le début compte le lendemain. Nouveau pointage sans départ : la personne est encore là. Une pause saisie ici remplace les pauses pointées.', 'The previous value and your name are kept. An end before the start counts as the next day. A new punch without departure: the person is still here. A break typed here replaces the punched breaks.')}>
          <ServerCheck lang={lang} url="/api/staff/clock/correct" need={['in']} times={['in', 'out', 'breakFrom', 'breakTo']} extra={{ forMerchant: stamp, date: shown }}><BoundNotice lang={lang} rules={{ in: { kind: 'time' }, out: { kind: 'time' }, breakFrom: [{ kind: 'time' }, { kind: 'with', other: 'breakTo' }], breakTo: [{ kind: 'time' }, { kind: 'with', other: 'breakFrom' }] }}><ApiForm action="/api/staff/clock/correct" lang={lang} extra={{ forMerchant: stamp, date: shown }} fields={[
            { name: 'punch', label: pick(lang, 'Pointage à corriger', 'Punch to correct'), type: 'select', options: [{ value: '', label: pick(lang, 'Nouveau pointage', 'New punch') }, ...dayPunches.map((p) => ({ value: p.id, label: named.line(name(p.employeeId), `${short(p.in)} → ${p.out === null ? '…' : short(p.out)}`) }))] },
            { name: 'employeeId', label: pick(lang, 'Employé (nouveau pointage)', 'Employee (new punch)'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') }, ...(roster?.ok ? roster.list : []).map((e) => ({ value: e.id, label: named.name(e.name) }))] },
            { name: 'in', label: pick(lang, 'Arrivée (HH:MM)', 'Arrival (HH:MM)'), required: true, placeholder: '09:00' },
            { name: 'out', label: pick(lang, 'Départ (HH:MM, vide : inchangé)', 'Departure (HH:MM, empty: unchanged)'), placeholder: '17:00' },
            { name: 'breakFrom', label: pick(lang, 'Pause de', 'Break from'), placeholder: '12:00' },
            { name: 'breakTo', label: pick(lang, 'Pause à', 'Break to'), placeholder: '12:30' },
            { name: 'dropBreak', label: pick(lang, 'Pause pointée hors des nouvelles heures', 'Punched break outside the new hours'), type: 'select', options: [{ value: '', label: pick(lang, 'La garder', 'Keep it') }, { value: '1', label: pick(lang, 'La retirer', 'Remove it') }] },
          ]} submit={pick(lang, 'Enregistrer la correction', 'Save the correction')} done={pick(lang, 'Correction enregistrée.', 'Correction saved.')} /></BoundNotice></ServerCheck>
        </Card>
      )}
    </>
  );
}

/** Notes on the shifts of the week on screen (schedule screen). */
export function ShiftNotes({ lang, stamp, shifts, hours }: { lang: Lang; stamp: string; shifts: Array<{ id: string; label: string; note?: string }>; hours: number }) {
  const remind = (
    <Card title={pick(lang, 'Rappel avant un quart', 'Reminder before a shift')} icon="megaphone" sub={pick(lang, 'Affiché à la personne sur la pointeuse et son accueil. Aucun courriel ni texto n’est envoyé. 0 : aucun rappel.', 'Shown to the person on the time clock and home screens. No e-mail or text message is sent. 0: no reminder.')}>
      <BoundNotice lang={lang} rules={{ hours: { kind: 'number', min: 0, max: 72, int: true } }}><ApiForm action="/api/staff/reminders" lang={lang} extra={{ forMerchant: stamp }} fields={[{ name: 'hours', label: pick(lang, 'Heures avant le début (0 à 72)', 'Hours before the start (0 to 72)'), required: true, defaultValue: String(hours) }]} submit={pick(lang, 'Enregistrer le délai', 'Save the delay')} done={pick(lang, 'Délai enregistré.', 'Delay saved.')} /></BoundNotice>
    </Card>
  );
  if (!shifts.length) return remind;
  const options = [{ value: '', label: pick(lang, 'Choisir un quart…', 'Choose a shift…') }, ...shifts.map((s) => ({ value: s.id, label: s.label }))];
  return (
    <>
    {remind}
    <Card title={pick(lang, 'Pause prévue', 'Planned break')} icon="clock" sub={pick(lang, 'Comparée à la pause pointée. Rien n’est déduit. Champs vides : retirer la pause.', 'Compared with the punched break. Nothing is deducted. Empty fields: remove the break.')}>
      <ServerCheck lang={lang} url="/api/staff/schedule/pause" need={['shiftId', 'from', 'minutes']} times={['from']} extra={{ forMerchant: stamp }}><BoundNotice lang={lang} rules={{ from: [{ kind: 'time' }, { kind: 'with', other: 'minutes' }], minutes: [{ kind: 'number', min: 5, max: 180, int: true }, { kind: 'with', other: 'from' }] }}><ApiForm action="/api/staff/schedule/pause" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'shiftId', label: pick(lang, 'Quart', 'Shift'), type: 'select', options },
        { name: 'from', label: pick(lang, 'Début de la pause (HH:MM)', 'Break start (HH:MM)'), placeholder: '12:00' },
        { name: 'minutes', label: pick(lang, 'Durée (minutes)', 'Length (minutes)'), placeholder: '30' },
      ]} submit={pick(lang, 'Enregistrer la pause', 'Save the break')} done={pick(lang, 'Pause enregistrée.', 'Break saved.')} /></BoundNotice></ServerCheck>
    </Card>
    <Card title={pick(lang, 'Notes de quart', 'Shift notes')} icon="chat" sub={pick(lang, 'Une consigne courte, lue par la personne sur la pointeuse. Aucun motif ni renseignement personnel.', 'A short instruction, read by the person on the time clock. No reason or personal information.')}>
      <CutNotice lang={lang} rules={{ note: { max: 140, how: 'refused', tidy: true } }}><ApiForm action="/api/staff/schedule/note" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'shiftId', label: pick(lang, 'Quart', 'Shift'), type: 'select', options },
        { name: 'note', label: pick(lang, 'Note (vide pour la retirer)', 'Note (empty to remove it)') },
      ]} submit={pick(lang, 'Enregistrer la note', 'Save the note')} done={pick(lang, 'Note enregistrée.', 'Note saved.')} /></CutNotice>
    </Card>
    </>
  );
}
