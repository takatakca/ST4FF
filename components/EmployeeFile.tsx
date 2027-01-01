// One employee on one screen: what ST4FF holds and what Clover says. The wage is shown to the owner only.
import { ApiForm } from './ApiForm';
import { RemoveButton } from './RemoveButton';
import { limits } from './Requests';
import { Retry } from './Retry';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { money, pick, type Lang } from '@/lib/core/i18n';
import { appTimeZone, localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { tierAtLeast } from '@/lib/app';
import { listAvailability } from '@/lib/domain/availability';
import { dueness, KINDS, listCertificates } from '@/lib/domain/certificates';
import { say } from '@/lib/domain/errors';
import { dayLabel, duration, roleName, plain } from '@/lib/domain/format';
import { listLeave } from '@/lib/domain/leave';
import { screenStamp } from '@/lib/domain/same-business';
import { employees, listPlanned, weekOf } from '@/lib/domain/staff';
import { listRequests } from '@/lib/domain/time-off';
import { DocBadge } from './Onboarding';
import { DOCS, onboardingOf } from '@/lib/domain/onboarding';
import { breakMinutes, listPunches, presentMinutes } from '@/lib/domain/timeclock';

const line = { padding: '8px 0' } as const;
const range = (lang: Lang, r: { from: string; to: string }) => (r.from === r.to ? dayLabel(lang, r.from) : `${dayLabel(lang, r.from)} → ${dayLabel(lang, r.to)}`);

export async function EmployeeFile({ ctx, id }: { ctx: PageCtx; id: string }) {
  const { lang, merchantId, tier } = ctx;
  const mid = merchantId!;
  const back = <p className="no-print"><a className="btn ghost" href="/app/employees">{pick(lang, '← Tous les employés', '← All employees')}</a></p>;
  const roster = await employees(mid);
  if (!roster.ok) return <>{back}<Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} /></>;
  const person = roster.list.find((e) => e.id === id);
  if (!person) return <>{back}<Empty icon="users">{pick(lang, 'Cet employé n’est pas (ou plus) dans Clover.', 'This employee is not (or no longer) in Clover.')}</Empty></>;
  const today = localDate();
  const premium = tierAtLeast(tier, 'premium');
  const stamp = screenStamp(ctx.session);
  const edit = premium && ctx.can('staff.schedule');
  const since = Date.now() - 14 * 86400_000;
  const [availability, leave, requests, planned, punches, certificates] = premium
    ? await Promise.all([listAvailability(mid), listLeave(mid), listRequests(mid), listPlanned(mid, today, weekOf(today, 2).to), listPunches(mid), listCertificates(mid)])
    : [new Map(), [], [], [], [], []] as const;
  const onboarding = premium && ctx.can('staff.schedule') ? await onboardingOf(mid, id) : null;
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  const days = availability.get(id);
  const myLeave = leave.filter((l) => l.employeeId === id && l.to >= today);
  const waiting = requests.filter((r) => r.employeeId === id && r.state === 'asked' && r.to >= today);
  const shifts = planned.filter((s) => s.employeeId === id && s.date >= today).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`)).slice(0, 10);
  const recent = punches.filter((p) => p.employeeId === id && p.in >= since).reverse();
  const mine = certificates.filter((c) => c.employeeId === id);
  return (
    <>
      {back}
      <Card title={person.name} icon="user" sub={roleName(lang, person.role)}>
        {ctx.role === 'owner'
          ? <p style={line}>{pick(lang, 'Taux horaire : ', 'Hourly wage: ')}{person.wageCents === null ? pick(lang, 'non entré', 'not entered') : `${money(person.wageCents, lang)}/h`} · <a href="/app/wages">{pick(lang, 'Changer', 'Change')}</a></p>
          : <p className="muted small">{pick(lang, 'Le taux horaire est affiché au propriétaire seulement sur cette fiche.', 'The hourly wage is shown to the owner only on this page.')}</p>}
      </Card>
      {!premium ? <Card title={pick(lang, 'Fiche complète', 'Full file')} icon="lock"><p className="muted">{pick(lang, 'Disponibilités, congés, quarts, pointages et échéances demandent le forfait Premium.', 'Availability, time off, shifts, punches and deadlines need the Premium plan.')}</p></Card> : (
        <>
          <Card title={pick(lang, 'Disponibilités', 'Availability')} icon="clock">
            <p style={line}>{days ? limits(lang, days) : pick(lang, 'Rien d’indiqué.', 'Nothing given.')}</p>
          </Card>
          <Card title={pick(lang, 'Congés', 'Time off')} icon="calendar" right={<Badge>{plain(lang, myLeave.length)}</Badge>}>
            {myLeave.length === 0 && waiting.length === 0 && <p className="muted">{pick(lang, 'Aucun congé à venir.', 'No upcoming time off.')}</p>}
            {myLeave.map((l) => <div key={l.id} style={line}>{range(lang, l)} <Badge tone="ok">{pick(lang, 'Approuvé', 'Approved')}</Badge></div>)}
            {waiting.map((r) => <div key={r.id} style={line}>{range(lang, r)} <Badge tone="warn">{pick(lang, 'En attente', 'Waiting')}</Badge> <a href="/app/requests">{pick(lang, 'Répondre', 'Answer')}</a></div>)}
          </Card>
          <Card title={pick(lang, 'Prochains quarts et notes', 'Next shifts and notes')} icon="list" right={<Badge>{plain(lang, shifts.length)}</Badge>}>
            {shifts.length === 0 && <p className="muted">{pick(lang, 'Aucun quart prévu.', 'No shift planned.')}</p>}
            {shifts.map((s) => <div key={s.id} style={line}>{dayLabel(lang, s.date)} · {s.start} → {s.end}{s.pause && <span className="muted small"> · {pick(lang, 'pause', 'break')} {s.pause.from} ({s.pause.minutes} min)</span>}{s.note && <div className="muted small">{pick(lang, 'Note : ', 'Note: ')}{s.note}</div>}</div>)}
          </Card>
          <Card title={pick(lang, 'Pointages des 14 derniers jours', 'Punches of the last 14 days')} icon="clock" right={<Badge>{plain(lang, recent.length)}</Badge>} sub={pick(lang, 'Pointages de ST4FF ; la paie reste calculée avec Clover.', 'ST4FF punches; payroll is still worked out from Clover.')}>
            {recent.length === 0 && <p className="muted">{pick(lang, 'Aucun pointage.', 'No punch.')}</p>}
            {recent.map((p) => <div key={p.id} style={line}>{dayLabel(lang, p.date)} · {time(p.in)} → {p.out === null ? <Badge tone="ok">{pick(lang, 'Présent', 'In')}</Badge> : time(p.out)} <span className="muted small">{duration(lang, presentMinutes(p))}{breakMinutes(p) > 0 ? ` · ${pick(lang, 'dont pause', 'including break')} ${duration(lang, breakMinutes(p))}` : ''}</span>{p.auto && <> <Badge tone="stop">{pick(lang, 'Départ automatique', 'Automatic clock-out')}</Badge></>}</div>)}
          </Card>
          {onboarding && (
            <Card title={pick(lang, 'Documents', 'Documents')} icon="book" sub={pick(lang, 'L’état seulement : aucun fichier n’est gardé.', 'Status only: no file is kept.')}>
              {Object.entries(DOCS).map(([k, v]) => <div key={k} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', ...line }}><span>{pick(lang, v[0], v[1])}</span><DocBadge lang={lang} state={onboarding.docs[k]} /></div>)}
              <a href="/app/onboarding">{pick(lang, 'Gérer dans Intégration', 'Manage in Onboarding')}</a>
            </Card>
          )}
          <Card title={pick(lang, 'Formations et permis', 'Trainings and permits')} icon="shield" sub={pick(lang, 'Le type et la date d’échéance seulement. Signalé 60 jours avant ; aucun envoi.', 'Kind and expiry date only. Flagged 60 days ahead; nothing is sent.')}>
            {mine.length === 0 && <p className="muted">{pick(lang, 'Aucune échéance notée.', 'No deadline recorded.')}</p>}
            {mine.map((c) => { const due = dueness(c.expires, today); return (
              <div key={c.kind} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', ...line }}>
                <div>{pick(lang, KINDS[c.kind][0], KINDS[c.kind][1])}<div className="muted small">{pick(lang, 'Échéance : ', 'Expires: ')}{dayLabel(lang, c.expires)} {c.expires.slice(0, 4)}</div>{due !== 'ok' && <Badge tone={due === 'expired' ? 'stop' : 'warn'}>{due === 'expired' ? pick(lang, 'Expiré', 'Expired') : pick(lang, 'Bientôt', 'Soon')}</Badge>}</div>
                {edit && <RemoveButton screen={stamp} lang={lang} done="echeance" url={`/api/staff/certificates?employee=${encodeURIComponent(id)}&kind=${c.kind}`} label={pick(lang, 'Retirer', 'Remove')} confirm={pick(lang, 'Retirer cette échéance ?', 'Remove this deadline?')} />}
              </div>
            ); })}
            {edit && <ApiForm action="/api/staff/certificates" lang={lang} extra={{ forMerchant: stamp, employeeId: id }} fields={[
              { name: 'kind', label: pick(lang, 'Formation ou permis', 'Training or permit'), type: 'select', options: Object.entries(KINDS).map(([k, v]) => ({ value: k, label: pick(lang, v[0], v[1]) })) },
              { name: 'expires', label: pick(lang, 'Échéance', 'Expiry date'), type: 'date', required: true },
            ]} submit={pick(lang, 'Noter l’échéance', 'Record the deadline')} done={pick(lang, 'Échéance notée.', 'Deadline recorded.')} />}
          </Card>
        </>
      )}
    </>
  );
}
