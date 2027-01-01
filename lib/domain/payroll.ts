// VIP — the payroll file for a period of 1 to 6 whole weeks: one line per employee and per week, so overtime stays
// right. Nothing is sent anywhere: the person downloads it.
import { localDate } from '../core/time';
import { csv } from './rules';
import { readPeriod, weekOf, weekReport } from './staff';

export const MAX_WEEKS = 6;
export interface PayLine { weekFrom: string; weekTo: string; employeeId: string; name: string; regularHours: number; overtimeHours: number; grossPayCad: number | null }
export interface Payroll { from: string; to: string; lines: PayLine[] }

export const period = (offset: unknown, weeks: unknown) => ({
  offset: Math.max(-52, Math.min(0, Math.trunc(Number(offset)) || 0)),
  weeks: Math.max(1, Math.min(MAX_WEEKS, Math.trunc(Number(weeks)) || 1)),
});

/** `weeks` weeks ending with the week `offset` (0 = this week). Fails as a whole if Clover cannot be read. */
export async function payroll(mid: string, offset: number, weeks: number): Promise<{ ok: true; data: Payroll } | { ok: false; error: string }> {
  const lines: PayLine[] = [];
  let from = ''; let to = '';
  // People and shifts are read once for the whole period, not once per week.
  const read = await readPeriod(mid, weekOf(localDate(), offset - (weeks - 1)).from);
  if (!read.ok) return read;
  for (let i = weeks - 1; i >= 0; i--) {
    const w = weekOf(localDate(), offset - i);
    from ||= w.from; to = w.to;
    const r = await weekReport(mid, w.from, w.to, Date.now(), read);
    if (!r.ok) return r;
    for (const x of r.rows) if (x.hours > 0) lines.push({ weekFrom: w.from, weekTo: w.to, employeeId: x.employeeId, name: x.name, regularHours: x.regularHours, overtimeHours: x.overtimeHours, grossPayCad: x.payCents === null ? null : x.payCents / 100 });
  }
  return { ok: true, data: { from, to, lines } };
}

export const payrollCsv = (p: Payroll) => csv([
  ['week_from', 'week_to', 'employee_id', 'name', 'regular_hours', 'overtime_hours', 'gross_pay_cad'],
  ...p.lines.map((l) => [l.weekFrom, l.weekTo, l.employeeId, l.name, l.regularHours.toFixed(2), l.overtimeHours.toFixed(2), l.grossPayCad === null ? '' : l.grossPayCad.toFixed(2)]),
]);
