// The week's ST4FF punches per person, to read and print. Presence and breaks are shown apart: nothing is deducted or
// rounded, and this is not the payroll export (which reads Clover).
import { PrintButton } from './PrintButton';
import { WeekBound, WEEKS_BACK } from './WeekBound';
import { Retry } from './Retry';
import { Card, Empty } from './ui';
import { Badge } from './Badge';
import { pick } from '@/lib/core/i18n';
import { appTimeZone, localDate } from '@/lib/core/time';
import type { PageCtx } from '@/lib/core/page';
import { say } from '@/lib/domain/errors';
import { dayLabel, duration, goneName } from '@/lib/domain/format';
import { employees, weekOf } from '@/lib/domain/staff';
import { breakMinutes, closeForgotten, listPunches, presentMinutes } from '@/lib/domain/timeclock';

export async function Timesheets({ ctx, offset }: { ctx: PageCtx; offset: number }) {
  const { lang, merchantId } = ctx;
  const mid = merchantId!;
  const w = weekOf(localDate(), offset);
  await closeForgotten(mid);
  const [roster, all] = await Promise.all([employees(mid), listPunches(mid)]);
  if (!roster.ok) return <Retry lang={lang} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA')} text={say(lang, roster.error)} />;
  const names = new Map(roster.list.map((e) => [e.id, e.name]));
  const punches = all.filter((p) => p.date >= w.from && p.date <= w.to);
  const ids = [...new Set(punches.map((p) => p.employeeId))].sort((a, b) => (names.get(a) ?? '').localeCompare(names.get(b) ?? '', 'fr'));
  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { hour: '2-digit', minute: '2-digit', timeZone: appTimeZone() });
  return (
    <>
      <div className="row no-print" style={{ marginBottom: 16 }}>
        {offset > -WEEKS_BACK && <a className="btn ghost" href={`/app/timesheets?week=${offset - 1}`}>{pick(lang, 'Semaine précédente', 'Previous week')}</a>}
        <WeekBound lang={lang} offset={offset} />
        {offset < 0 && <a className="btn ghost" href={`/app/timesheets?week=${offset + 1}`}>{pick(lang, 'Semaine suivante', 'Next week')}</a>}
        {punches.length > 0 && <PrintButton label={pick(lang, 'Imprimer les feuilles', 'Print the timesheets')} />}
      </div>
      <p className="muted">{dayLabel(lang, w.from)} → {dayLabel(lang, w.to)} · {pick(lang, 'Pointages de ST4FF, rien de déduit. La paie reste calculée avec Clover.', 'ST4FF punches, nothing deducted. Payroll is still worked out from Clover.')}</p>
      {ids.length === 0 ? <Card title={pick(lang, 'Feuilles de temps', 'Timesheets')} icon="clock"><Empty icon="clock">{pick(lang, 'Aucun pointage cette semaine.', 'No punch this week.')}</Empty></Card> : ids.map((id) => {
        const mine = punches.filter((p) => p.employeeId === id);
        const present = mine.reduce((t, p) => t + presentMinutes(p), 0); const breaks = mine.reduce((t, p) => t + breakMinutes(p), 0);
        return (
          <Card key={id} title={names.get(id) ?? goneName(lang, id)} icon="user" sub={`${pick(lang, 'Présence', 'Present')} ${duration(lang, present)} · ${pick(lang, 'pauses', 'breaks')} ${duration(lang, breaks)}`}>
            {mine.map((p) => (
              <div key={p.id} style={{ padding: '6px 0', overflowWrap: 'anywhere' }}>{dayLabel(lang, p.date)} · {time(p.in)} → {p.out === null ? <Badge tone="ok">{pick(lang, 'Présent', 'In')}</Badge> : time(p.out)}
                <span className="muted small"> {duration(lang, presentMinutes(p))}{breakMinutes(p) > 0 ? ` · ${pick(lang, 'pause', 'break')} ${duration(lang, breakMinutes(p))}` : ''}</span>
                {p.auto ? <> <Badge tone="stop">{pick(lang, 'À vérifier', 'To check')}</Badge></> : p.history.length > 0 && <span className="muted small"> · {pick(lang, 'corrigé', 'corrected')}</span>}
              </div>
            ))}
          </Card>
        );
      })}
    </>
  );
}
