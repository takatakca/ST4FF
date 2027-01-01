// The time clock: one's own arrival, break and departure; for a manager, who is there, the gap with the plan and
// corrections.
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { Badge, Banner, Card, Empty } from './ui';
import { pick, type Lang } from '@/lib/core/i18n';
import { appTimeZone, localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { dayLabel, duration, goneName } from '@/lib/domain/format';
import { screenStamp } from '@/lib/domain/same-business';
import { employees, listPlanned } from '@/lib/domain/staff';
import { breakMinutes, gap, listPunches, onBreak, presentMinutes, startsAt, type Punch } from '@/lib/domain/timeclock';

const row = { display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '12px 0' } as const;
const big = { minHeight: 64, fontSize: 20, flex: '1 1 140px' } as const;

export async function TimeClock({ ctx, day }: { ctx: PageCtx; day?: string }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const me = ctx.session?.employeeId ?? '';
  const stamp = screenStamp(ctx.session);
  const manager = ctx.can('staff.schedule');
  const now = Date.now();
  const today = localDate(now);
  const shown = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) && day <= today ? day : today;
  const move = (k: number) => new Date(Date.parse(`${shown}T12:00:00Z`) + k * 86400_000).toISOString().slice(0, 10);
  const [punches, planned, roster] = await Promise.all([listPunches(mid), listPlanned(mid, shown < today ? shown : today, move(8) > today ? move(8) : today), manager ? employees(mid) : null]);
  const names = new Map((roster?.ok ? roster.list : []).map((e) => [e.id, e.name]));
  const name = (id: string) => names.get(id) ?? goneName(lang, id);
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  const open = punches.filter((p) => p.employeeId === me && p.out === null).pop();
  const mine = punches.filter((p) => p.employeeId === me && (p.date === today || p.out === null));
  const coming = planned.filter((s) => s.employeeId === me && s.date >= today).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`)).slice(0, 3);
  const dayPunches = punches.filter((p) => p.date === shown);
  const absent = planned.filter((s) => s.date === shown && startsAt(s) < now && !dayPunches.some((p) => p.employeeId === s.employeeId));
  const press = (what: 'in' | 'break' | 'resume' | 'out', label: string) =>
    <RemoveButton screen={stamp} lang={lang} method="POST" done={`clock_${what}`} url={`/api/staff/clock?do=${what}`} label={label} />;

  const gapText = (p: Punch) => {
    const g = gap(p, planned);
    if (!g) return pick(lang, 'Aucun quart prévu ce jour-là.', 'No shift planned that day.');
    const side = (m: number, fr: string, en: string) => (m === 0 ? pick(lang, `${fr} à l’heure prévue`, `${en} on time`) : pick(lang, `${fr} ${duration(lang, Math.abs(m))} ${m > 0 ? 'après' : 'avant'} l’heure prévue`, `${en} ${duration(lang, Math.abs(m))} ${m > 0 ? 'after' : 'before'} the planned time`));
    return `${pick(lang, 'Prévu', 'Planned')} ${g.shift.start} → ${g.shift.end} · ${side(g.start, 'arrivée', 'arrived')}${g.end === null ? '' : ` · ${side(g.end, 'départ', 'left')}`}`;
  };
  const line = (p: Punch) => (
    <>
      <div>{time(p.in)} → {p.out === null ? <Badge tone={onBreak(p) ? 'warn' : 'ok'}>{onBreak(p) ? pick(lang, 'En pause', 'On break') : pick(lang, 'Présent', 'In')}</Badge> : time(p.out)}</div>
      <div className="muted small">{pick(lang, 'Présence', 'Present')} {duration(lang, presentMinutes(p, now))}{breakMinutes(p, now) > 0 ? ` · ${pick(lang, 'dont pause', 'including break')} ${duration(lang, breakMinutes(p, now))}` : ''}</div>
      <div className="muted small">{gapText(p)}</div>
      {p.history.length > 0 && <div className="muted small">{pick(lang, 'Corrigé par', 'Corrected by')} {p.history[p.history.length - 1].by}</div>}
    </>
  );
  return (
    <>
      <Banner tone="info">{pick(lang, 'Pointages tenus par ST4FF. Les heures, les coûts et l’export de paie restent calculés à partir des pointages de Clover.', 'Punches kept by ST4FF. Hours, costs and the payroll export are still worked out from Clover clock-ins.')}</Banner>
      <Card title={pick(lang, 'Mon pointage', 'My clock')} icon="clock" sub={!open ? pick(lang, 'Vous n’êtes pas pointé.', 'You are not clocked in.') : onBreak(open) ? pick(lang, 'En pause.', 'On a break.') : pick(lang, `Pointé depuis ${time(open.in)}.`, `Clocked in since ${time(open.in)}.`)}>
        {me ? (
          <div className="row" style={{ gap: 12 }}>
            {!open && <span style={big}>{press('in', pick(lang, 'Pointer mon arrivée', 'Clock in'))}</span>}
            {open && !onBreak(open) && <span style={big}>{press('break', pick(lang, 'Commencer une pause', 'Start a break'))}</span>}
            {open && onBreak(open) && <span style={big}>{press('resume', pick(lang, 'Terminer la pause', 'End the break'))}</span>}
            {open && <span style={big}>{press('out', pick(lang, 'Pointer mon départ', 'Clock out'))}</span>}
          </div>
        ) : <p className="muted">{pick(lang, 'Clover n’a pas dit quel employé vous êtes : ouvrez l’application depuis Clover.', 'Clover did not say which employee you are: open the app from Clover.')}</p>}
        {mine.map((p) => <div key={p.id} style={{ padding: '10px 0' }}>{line(p)}</div>)}
        {coming.length > 0 && <><h3 style={{ marginBottom: 4 }}>{pick(lang, 'Mes prochains quarts', 'My next shifts')}</h3>
          {coming.map((s) => <div key={s.id} style={{ padding: '6px 0' }}>{dayLabel(lang, s.date)} · {s.start} → {s.end}{s.note && <div className="banner banner-info" style={{ marginTop: 4 }}>{pick(lang, 'Note : ', 'Note: ')}{s.note}</div>}</div>)}</>}
      </Card>
      {manager && (
        <Card title={pick(lang, `Pointages du ${dayLabel(lang, shown)}`, `Punches of ${dayLabel(lang, shown)}`)} icon="users" right={<Badge>{dayPunches.filter((p) => p.out === null).length} {pick(lang, 'présent(s)', 'in')}</Badge>}>
          <div className="row no-print"><a className="btn ghost" href={`/app/clock?day=${move(-1)}`}>{pick(lang, 'Jour précédent', 'Previous day')}</a>{shown < today && <a className="btn ghost" href={`/app/clock?day=${move(1)}`}>{pick(lang, 'Jour suivant', 'Next day')}</a>}</div>
          {dayPunches.length === 0 && absent.length === 0 && <Empty icon="clock">{pick(lang, 'Aucun pointage ce jour-là.', 'No punch that day.')}</Empty>}
          {dayPunches.map((p) => <div key={p.id} style={{ padding: '10px 0' }}><strong>{name(p.employeeId)}</strong>{line(p)}</div>)}
          {absent.map((s) => <div key={s.id} style={row}><div><strong>{name(s.employeeId)}</strong><div className="muted small">{pick(lang, 'Prévu', 'Planned')} {s.start} → {s.end}</div></div><Badge tone="warn">{pick(lang, 'Pas de pointage', 'No punch')}</Badge></div>)}
        </Card>
      )}
      {manager && (
        <Card title={pick(lang, 'Corriger ou ajouter un pointage', 'Correct or add a punch')} icon="repeat" sub={pick(lang, 'L’ancienne valeur et votre nom sont gardés. Une fin avant le début compte le lendemain.', 'The previous value and your name are kept. An end before the start counts as the next day.')}>
          <ApiForm action="/api/staff/clock/correct" lang={lang} extra={{ forMerchant: stamp, date: shown }} fields={[
            { name: 'punch', label: pick(lang, 'Pointage à corriger', 'Punch to correct'), type: 'select', options: [{ value: '', label: pick(lang, 'Nouveau pointage', 'New punch') }, ...dayPunches.map((p) => ({ value: p.id, label: `${name(p.employeeId)} · ${time(p.in)} → ${p.out === null ? '…' : time(p.out)}` }))] },
            { name: 'employeeId', label: pick(lang, 'Employé (nouveau pointage)', 'Employee (new punch)'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un employé…', 'Choose an employee…') }, ...(roster?.ok ? roster.list : []).map((e) => ({ value: e.id, label: e.name }))] },
            { name: 'in', label: pick(lang, 'Arrivée (HH:MM)', 'Arrival (HH:MM)'), required: true, placeholder: '09:00' },
            { name: 'out', label: pick(lang, 'Départ (HH:MM)', 'Departure (HH:MM)'), placeholder: '17:00' },
            { name: 'breakFrom', label: pick(lang, 'Pause de', 'Break from'), placeholder: '12:00' },
            { name: 'breakTo', label: pick(lang, 'Pause à', 'Break to'), placeholder: '12:30' },
          ]} submit={pick(lang, 'Enregistrer la correction', 'Save the correction')} done={pick(lang, 'Correction enregistrée.', 'Correction saved.')} />
        </Card>
      )}
    </>
  );
}

/** Notes on the shifts of the week on screen (schedule screen). */
export function ShiftNotes({ lang, stamp, shifts }: { lang: Lang; stamp: string; shifts: Array<{ id: string; label: string; note?: string }> }) {
  if (!shifts.length) return null;
  return (
    <Card title={pick(lang, 'Notes de quart', 'Shift notes')} icon="chat" sub={pick(lang, 'Une consigne courte, lue par la personne sur la pointeuse. Aucun motif ni renseignement personnel.', 'A short instruction, read by the person on the time clock. No reason or personal information.')}>
      <ApiForm action="/api/staff/schedule/note" lang={lang} extra={{ forMerchant: stamp }} fields={[
        { name: 'shiftId', label: pick(lang, 'Quart', 'Shift'), type: 'select', options: [{ value: '', label: pick(lang, 'Choisir un quart…', 'Choose a shift…') }, ...shifts.map((s) => ({ value: s.id, label: s.label }))] },
        { name: 'note', label: pick(lang, 'Note (vide pour la retirer)', 'Note (empty to remove it)') },
      ]} submit={pick(lang, 'Enregistrer la note', 'Save the note')} done={pick(lang, 'Note enregistrée.', 'Note saved.')} />
    </Card>
  );
}
