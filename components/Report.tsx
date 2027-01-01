import { PrintButton } from './PrintButton';
import { Retry } from './Retry';
import { Badge, Card, Empty, Stat } from './ui';
import { money, pick } from '@/lib/core/i18n';
import { localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { say } from '@/lib/domain/errors';
import { dayLabel, goneName, num } from '@/lib/domain/format';
import { project } from '@/lib/domain/forecast';
import { listLeave } from '@/lib/domain/leave';
import { weekRows } from '@/lib/domain/report';
import { employees, listPlanned, weekOf } from '@/lib/domain/staff';
import { listPunches } from '@/lib/domain/timeclock';

export async function Report({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const w = weekOf(localDate(), offset);
  const [roster, planned, punches, leave] = await Promise.all([employees(mid), listPlanned(mid, w.from, w.to), listPunches(mid), listLeave(mid)]);
  if (!roster.ok) return <Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} />;
  const names = new Map(roster.list.map((e) => [e.id, e.name]));
  const rows = weekRows(w, planned, punches, leave).sort((a, b) => (names.get(a.employeeId) ?? '').localeCompare(names.get(b.employeeId) ?? '', 'fr'));
  const sum = (k: 'planned' | 'punched' | 'punches' | 'late' | 'auto' | 'off') => rows.reduce((t, r) => t + r[k], 0);
  const showCost = ctx.can('staff.wages');
  const cost = showCost ? project(planned.filter((s) => s.date >= w.from && s.date <= w.to), new Map(roster.list.map((e) => [e.id, e.wageCents]))) : null;
  const h = (n: number) => `${num(lang, n)} h`;
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16 }}>
        <a className="btn ghost" href={`/app/report?week=${offset - 1}`}>{pick(lang, 'Semaine précédente', 'Previous week')}</a>
        <a className="btn ghost" href={`/app/report?week=${offset + 1}`}>{pick(lang, 'Semaine suivante', 'Next week')}</a>
        <PrintButton label={pick(lang, 'Imprimer le rapport', 'Print the report')} />
      </div>
      <Card title={`${dayLabel(lang, w.from)} → ${dayLabel(lang, w.to)}`} icon="chart" sub={pick(lang, 'D’après l’horaire et les pointages de ST4FF. Les heures et le coût réels de Clover sont à l’écran « Semaine ».', 'From the ST4FF schedule and punches. Real hours and cost from Clover are on the “Week” screen.')}>
        <div className="grid">
          <Stat label={pick(lang, 'Heures prévues', 'Planned hours')} value={h(sum('planned'))} />
          <Stat label={pick(lang, 'Heures pointées', 'Punched hours')} value={h(sum('punched'))} />
          {cost && <Stat label={pick(lang, 'Coût prévu (taux simple)', 'Planned cost (straight time)')} value={money(cost.costCents, lang)} />}
          <Stat label={pick(lang, 'Jours de congé', 'Days off')} value={sum('off')} />
          <Stat label={pick(lang, 'Arrivées après 5 min', 'Arrivals over 5 min late')} value={sum('late')} />
          <Stat label={pick(lang, 'Départs automatiques', 'Automatic clock-outs')} value={sum('auto')} />
        </div>
        {cost && cost.missing.length > 0 && <p className="muted small">{pick(lang, `Coût partiel : ${cost.missing.length} employé(s) sans taux.`, `Partial cost: ${cost.missing.length} employee(s) without a wage.`)}</p>}
      </Card>
      <Card title={pick(lang, 'Par personne', 'Per person')} icon="users">
        {rows.length === 0 ? <Empty icon="calendar">{pick(lang, 'Rien de prévu, de pointé ni de congé cette semaine.', 'Nothing planned, punched or off this week.')}</Empty> : rows.map((r) => (
          <div key={r.employeeId} style={{ padding: '10px 0', overflowWrap: 'anywhere' }}>
            <strong>{names.get(r.employeeId) ?? goneName(lang, r.employeeId)}</strong>
            <div className="muted small">{pick(lang, 'Prévu', 'Planned')} {h(r.planned)} ({r.shifts}) · {pick(lang, 'pointé', 'punched')} {h(r.punched)} ({r.punches}){r.off > 0 ? ` · ${pick(lang, 'congé', 'off')} ${r.off} ${pick(lang, 'j', 'd')}` : ''}</div>
            {r.late > 0 && <Badge tone="warn">{pick(lang, `${r.late} arrivée(s) en retard`, `${r.late} late arrival(s)`)}</Badge>}{' '}{r.auto > 0 && <Badge tone="stop">{pick(lang, `${r.auto} départ(s) automatique(s)`, `${r.auto} automatic clock-out(s)`)}</Badge>}
          </div>
        ))}
      </Card>
    </>
  );
}
