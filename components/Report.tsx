import { optionNames } from '@/lib/domain/option-name';
import { PrintButton } from './PrintButton';
import { Retry } from './Retry';
import { Banner, Card, Empty, Stat } from './ui';
import { Badge } from './Badge';
import { money, pick } from '@/lib/core/i18n';
import { localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { say } from '@/lib/domain/errors';
import { dayLabel, goneName, num, roleName, duration, plain } from '@/lib/domain/format';
import { listLeave } from '@/lib/domain/leave';
import { listOnboarding, progress } from '@/lib/domain/onboarding';
import { costOf, LATE_MINUTES, weekRows } from '@/lib/domain/report';
import { chosen, placeOf, places } from '@/lib/domain/places';
import { tierAtLeast } from '@/lib/app';
import { PlaceTabs } from './PlaceTabs';
import { WeekBound, WEEKS_BACK } from './WeekBound';
import { positions } from '@/lib/domain/positions';
import { published } from '@/lib/domain/publish';
import { employees, listPlanned, weekOf } from '@/lib/domain/staff';
import { dayBefore, gap, listPunches } from '@/lib/domain/timeclock';
import { nextDay } from '@/lib/domain/wall';

export async function Report({ ctx, offset, who, location }: { ctx: PageCtx; offset: number; who: string; location: string }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const w = weekOf(localDate(), offset);
  const [roster, planned, punches, leave, onboarding] = await Promise.all([employees(mid), listPlanned(mid, dayBefore(w.from), nextDay(w.to)), listPunches(mid), listLeave(mid), listOnboarding(mid)]);
  if (!roster.ok) return <Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} />;
  const names = new Map(roster.list.map((e) => [e.id, e.name]));
  const jobs = await positions(mid);
  const roles = new Map(roster.list.map((e) => [e.id, e.role]));
  const name = (id: string) => names.get(id) ?? goneName(lang, id);
  const where = tierAtLeast(ctx.tier, 'vip') ? await places(mid) : { list: [], home: {} };
  const here = chosen(where, location)?.id ?? '';
  // A punch counts where its planned shift is, else where the person belongs.
  const inPlace = published(planned).filter((s) => !here || placeOf(where, s) === here);
  const herePunches = punches.filter((p) => !here || placeOf(where, gap(p, published(planned))?.shift ?? { employeeId: p.employeeId }) === here);
  const hereLeave = leave.filter((l) => !here || where.home[l.employeeId] === here);
  const all = weekRows(w, inPlace, herePunches, hereLeave).sort((a, b) => name(a.employeeId).localeCompare(name(b.employeeId), 'fr'));
  const one = who && (names.has(who) || all.some((r) => r.employeeId === who)) ? who : '';
  const rows = one ? all.filter((r) => r.employeeId === one) : all;
  const open = onboarding.filter((o) => (!one || o.employeeId === one) && (!here || where.home[o.employeeId] === here));
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((t, r) => t + f(r), 0);
  const wages = new Map(roster.list.map((e) => [e.id, e.wageCents]));
  const showCost = ctx.can('staff.wages');
  const plannedCost = showCost ? costOf(rows, wages, 'planned') : null;
  const punchedCost = showCost ? costOf(rows, wages, 'punched') : null;
  const h = (n: number) => `${num(lang, n)} h`;
  const clocked = all.some((r) => r.punches > 0);
  const link = (o: number, e = one) => `/app/report?week=${o}${e ? `&employee=${encodeURIComponent(e)}` : ''}${here ? `&location=${here}` : ''}`;
  const days = (list: string[]) => list.map((d) => dayLabel(lang, d)).join(', ');
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 12 }}>
        {offset > -WEEKS_BACK && <a className="btn ghost" href={link(offset - 1)}>{pick(lang, 'Semaine précédente', 'Previous week')}</a>}
        <WeekBound lang={lang} offset={offset} />
        <a className="btn ghost" href={link(offset + 1)}>{pick(lang, 'Semaine suivante', 'Next week')}</a>
        <PrintButton label={pick(lang, 'Imprimer le rapport', 'Print the report')} />
      </div>
      <PlaceTabs lang={lang} list={where.list} current={here} path="/app/report" keep={{ week: String(offset), ...(one ? { employee: one } : {}) }} />
      <form method="get" action="/app/report" className="row no-print" style={{ marginBottom: 16, alignItems: 'end' }}>
        <input type="hidden" name="week" value={offset} />
        {here && <input type="hidden" name="location" value={here} />}
        <div className="field"><label htmlFor="employee">{pick(lang, 'Employé', 'Employee')}</label>
          <select id="employee" name="employee" defaultValue={one}><option value="">{pick(lang, 'Toute l’équipe', 'Whole team')}</option>{roster.list.map((e) => <option key={e.id} value={e.id}>{optionNames(roster.list.map((x) => x.name)).name(e.name)}</option>)}</select></div>
        <button type="submit" className="ghost">{pick(lang, 'Afficher', 'Show')}</button>
      </form>
      <Card title={`${here ? `${chosen(where, here)!.name} · ` : ''}${one ? `${name(one)} · ` : ''}${dayLabel(lang, w.from)} → ${dayLabel(lang, w.to)}`} icon="chart" sub={pick(lang, 'D’après l’horaire et les pointages de ST4FF, au taux simple, sans rien déduire. Ce n’est pas la paie : les heures et le coût de Clover sont à l’écran « Semaine ».', 'From the ST4FF schedule and punches, at straight time, with nothing deducted. This is not payroll: Clover hours and cost are on the “Week” screen.')}>
        {!clocked && <Banner tone="warn">{pick(lang, 'Aucun pointage ST4FF cette semaine : les absences et le coût pointé ne sont pas calculés.', 'No ST4FF punch this week: absences and punched cost are not worked out.')}</Banner>}
        <div className="grid">
          <Stat label={pick(lang, 'Heures prévues', 'Planned hours')} value={h(sum((r) => r.planned))} />
          <Stat label={pick(lang, 'Heures pointées', 'Punched hours')} value={clocked ? h(sum((r) => r.punched)) : '—'} />
          {plannedCost && <Stat label={pick(lang, 'Coût prévu', 'Planned cost')} value={money(plannedCost.cents, lang)} />}
          {punchedCost && <Stat label={pick(lang, 'Coût pointé', 'Punched cost')} value={clocked ? money(punchedCost.cents, lang) : '—'} />}
          <Stat label={pick(lang, `Retards (plus de ${LATE_MINUTES} min)`, `Late (over ${LATE_MINUTES} min)`)} value={sum((r) => r.late.length)} />
          <Stat label={pick(lang, 'Absences', 'Absences')} value={clocked ? sum((r) => r.absent.length) : '—'} />
          <Stat label={pick(lang, 'Jours de congé', 'Days off')} value={sum((r) => r.off.length)} />
          <Stat label={pick(lang, 'Pauses pointées', 'Punched breaks')} value={clocked ? h(sum((r) => r.breaks)) : '—'} />
        </div>
        {showCost && (plannedCost!.missing > 0 || punchedCost!.missing > 0) && <p className="muted small">{pick(lang, 'Coût partiel : au moins une personne n’a pas de taux.', 'Partial cost: at least one person has no wage.')}</p>}
      </Card>
      <Card title={pick(lang, 'Par personne', 'Per person')} icon="users">
        {rows.length === 0 ? <Empty icon="calendar">{pick(lang, 'Rien de prévu, de pointé ni de congé cette semaine.', 'Nothing planned, punched or off this week.')}</Empty> : rows.map((r) => (
          <div key={r.employeeId} style={{ padding: '10px 0', overflowWrap: 'anywhere' }}>
            <strong>{one ? name(r.employeeId) : <a href={link(offset, r.employeeId)}>{name(r.employeeId)}</a>}</strong>
            <div className="muted small">{pick(lang, 'Prévu', 'Planned')} {h(r.planned)} ({plain(lang, r.shifts)}) · {pick(lang, 'pointé', 'punched')} {h(r.punched)} ({r.punches})
              {showCost && wages.get(r.employeeId) != null ? ` · ${pick(lang, 'coût', 'cost')} ${money(Math.round(r.planned * wages.get(r.employeeId)!), lang)} → ${money(Math.round(r.punched * wages.get(r.employeeId)!), lang)}` : ''}</div>
            {r.late.length > 0 && <div className="small"><Badge tone="warn">{pick(lang, 'Retard', 'Late')}</Badge> {r.late.map((l) => `${dayLabel(lang, l.date)} (${duration(lang, l.minutes)})`).join(', ')}</div>}
            {r.absent.length > 0 && <div className="small"><Badge tone="stop">{pick(lang, 'Absence', 'Absence')}</Badge> {days(r.absent)}</div>}
            {r.off.length > 0 && <div className="small"><Badge>{pick(lang, 'Congé', 'Time off')}</Badge> {days(r.off)}</div>}
            {r.auto > 0 && <div className="small"><Badge tone="stop">{pick(lang, `${r.auto} départ(s) automatique(s) à vérifier`, `${r.auto} automatic clock-out(s) to check`)}</Badge></div>}
          </div>
        ))}
      </Card>
      <Card title={pick(lang, 'Par rôle', 'By role')} icon="shield">
        {rows.length === 0 ? <Empty icon="calendar">{pick(lang, 'Rien cette semaine.', 'Nothing this week.')}</Empty> : [...new Set(rows.map((r) => roles.get(r.employeeId) ?? ''))].map((role) => {
          const mine = rows.filter((r) => (roles.get(r.employeeId) ?? '') === role);
          const planned_ = costOf(mine, wages, 'planned'); const punched_ = costOf(mine, wages, 'punched');
          return (
            <div key={role} style={{ padding: '8px 0' }}><strong>{role ? roleName(lang, role) : pick(lang, 'Rôle inconnu', 'Unknown role')}</strong>
              <div className="muted small">{pick(lang, 'Prévu', 'Planned')} {h(mine.reduce((t, r) => t + r.planned, 0))} · {pick(lang, 'pointé', 'punched')} {h(mine.reduce((t, r) => t + r.punched, 0))}{showCost ? ` · ${pick(lang, 'coût', 'cost')} ${money(planned_.cents, lang)} → ${money(punched_.cents, lang)}` : ''}</div></div>
          );
        })}
      </Card>
      {jobs.list.length > 0 && (
        <Card title={pick(lang, 'Par poste', 'By position')} icon="users">
          {rows.length === 0 ? <Empty icon="calendar">{pick(lang, 'Rien cette semaine.', 'Nothing this week.')}</Empty> : [...jobs.list, { id: '', name: pick(lang, 'Sans poste', 'No position') }].map((x) => {
            const mine = rows.filter((r) => (jobs.of[r.employeeId] ?? '') === x.id);
            if (!mine.length) return null;
            return <div key={x.id || 'none'} style={{ padding: '8px 0' }}><strong>{x.name}</strong><div className="muted small">{pick(lang, 'Prévu', 'Planned')} {h(mine.reduce((t, r) => t + r.planned, 0))} · {pick(lang, 'pointé', 'punched')} {h(mine.reduce((t, r) => t + r.punched, 0))}{showCost ? ` · ${pick(lang, 'coût', 'cost')} ${money(costOf(mine, wages, 'planned').cents, lang)} → ${money(costOf(mine, wages, 'punched').cents, lang)}` : ''}</div></div>;
          })}
        </Card>
      )}
      <Card title={pick(lang, 'Intégrations en cours', 'Open onboardings')} icon="check" right={<Badge>{plain(lang, open.length)}</Badge>} sub={pick(lang, 'État d’aujourd’hui, pas de la semaine affichée.', 'As of today, not of the week shown.')}>
        {open.length === 0 ? <Empty icon="check">{pick(lang, 'Aucune intégration en cours.', 'No open onboarding.')}</Empty> : open.map((o) => { const p = progress(o); return (
          <div key={o.employeeId} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', padding: '8px 0' }}><span>{name(o.employeeId)}</span><Badge tone={p.done === p.total ? 'ok' : 'warn'}>{p.done} / {p.total}</Badge></div>
        ); })}
      </Card>
    </>
  );
}
