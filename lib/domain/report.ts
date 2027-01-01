// A week seen from what ST4FF holds: planned shifts, its own punches and time off. Display only: nothing is deducted,
// rounded or added, and no pay rule is applied. Clover hours, their cost and payroll are on their own screens.
import { breakMinutes, gap, presentMinutes, startsAt, type Punch } from './timeclock';
import { plannedLength, type Planned } from './staff';
import { onLeave, type Leave } from './leave';

export const LATE_MINUTES = 5;
export interface Late { date: string; minutes: number }
export interface ReportRow {
  employeeId: string; planned: number; shifts: number; punched: number; breaks: number; punches: number;
  late: Late[]; absent: string[]; auto: number; off: string[];
}

/** `absent`: a planned shift that has started, with no punch that day and no time off. Only counted when the week has
 *  punches at all — a business that does not use the clock is not « absent » every day. */
export function weekRows(week: { from: string; to: string }, planned: Planned[], punches: Punch[], leave: Leave[], now = Date.now()): ReportRow[] {
  const rows = new Map<string, ReportRow>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { employeeId: id, planned: 0, shifts: 0, punched: 0, breaks: 0, punches: 0, late: [], absent: [], auto: 0, off: [] }).get(id)!;
  const inside = (d: string) => d >= week.from && d <= week.to;
  const shifts = planned.filter((x) => inside(x.date));
  const week_ = punches.filter((x) => inside(x.date));
  for (const s of shifts) { const r = row(s.employeeId); r.planned += plannedLength(s); r.shifts++; }
  for (const p of week_) {
    const r = row(p.employeeId); r.punches++; r.punched += presentMinutes(p, now) / 60; r.breaks += breakMinutes(p, now) / 60;
    if (p.auto) r.auto++;
    const g = gap(p, shifts);
    // One late arrival per shift: a second punch after a break is not another one.
    if (g && g.start > LATE_MINUTES && !week_.some((o) => o.employeeId === p.employeeId && o.date === p.date && o.in < p.in)) r.late.push({ date: p.date, minutes: g.start });
  }
  if (week_.length) for (const s of shifts) {
    if (startsAt(s) >= now || onLeave(leave, s.employeeId, s.date) || week_.some((p) => p.employeeId === s.employeeId && p.date === s.date)) continue;
    const r = row(s.employeeId);
    if (!r.absent.includes(s.date)) r.absent.push(s.date);
  }
  for (const l of leave) for (let d = Date.parse(`${week.from}T12:00:00Z`); d <= Date.parse(`${week.to}T12:00:00Z`); d += 86400_000) {
    const date = new Date(d).toISOString().slice(0, 10);
    if (l.from <= date && date <= l.to) row(l.employeeId).off.push(date);
  }
  return [...rows.values()];
}

/** Hours × wage at straight time; people with no wage are left out and counted. */
export function costOf(rows: ReportRow[], wages: Map<string, number | null>, hours: 'planned' | 'punched'): { cents: number; missing: number } {
  let cents = 0; let missing = 0;
  for (const r of rows) {
    if (!r[hours]) continue;
    const wage = wages.get(r.employeeId);
    if (wage === null || wage === undefined) missing++; else cents += r[hours] * wage;
  }
  return { cents: Math.round(cents), missing };
}
