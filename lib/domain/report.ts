// A week seen from what ST4FF holds: planned shifts, its own punches and time off. Display only; Clover hours, their
// cost and payroll are on their own screens.
import { breakMinutes, gap, presentMinutes, type Punch } from './timeclock';
import { plannedLength, type Planned } from './staff';
import type { Leave } from './leave';

export interface ReportRow { employeeId: string; planned: number; shifts: number; punched: number; punches: number; late: number; auto: number; off: number }

export function weekRows(week: { from: string; to: string }, planned: Planned[], punches: Punch[], leave: Leave[], now = Date.now()): ReportRow[] {
  const rows = new Map<string, ReportRow>();
  const row = (id: string) => rows.get(id) ?? rows.set(id, { employeeId: id, planned: 0, shifts: 0, punched: 0, punches: 0, late: 0, auto: 0, off: 0 }).get(id)!;
  const inside = (d: string) => d >= week.from && d <= week.to;
  for (const s of planned.filter((x) => inside(x.date))) { const r = row(s.employeeId); r.planned += plannedLength(s); r.shifts++; }
  for (const p of punches.filter((x) => inside(x.date))) {
    const r = row(p.employeeId); r.punches++; r.punched += (presentMinutes(p, now) - breakMinutes(p, now)) / 60;
    if (p.auto) r.auto++;
    if ((gap(p, planned)?.start ?? 0) > 5) r.late++;
  }
  for (const l of leave) for (let d = Date.parse(`${week.from}T12:00:00Z`); d <= Date.parse(`${week.to}T12:00:00Z`); d += 86400_000) {
    const date = new Date(d).toISOString().slice(0, 10);
    if (l.from <= date && date <= l.to) row(l.employeeId).off++;
  }
  return [...rows.values()];
}
