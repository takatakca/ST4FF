// What the planned week would cost at straight time, against what the business usually sells. No overtime, premium or
// break rule is applied: this is a planning figure, not payroll.
import { cloverGetAll, mpath } from '../clover/api';
import { localDayRange, localDate } from '../core/time';
import { pace } from './pace';
import { plannedLength, weekOf, type Planned } from './staff';

export interface Projection { hours: number; costCents: number; missing: string[] }

export function project(shifts: Planned[], wages: Map<string, number | null>): Projection {
  let hours = 0; let cost = 0; const missing = new Set<string>();
  for (const s of shifts) {
    const h = plannedLength(s);
    hours += h;
    const wage = wages.get(s.employeeId);
    if (wage === null || wage === undefined) missing.add(s.employeeId); else cost += h * wage;
  }
  return { hours: Math.round(hours * 100) / 100, costCents: Math.round(cost), missing: [...missing] };
}

const CAP = 100_000;

/** Average weekly sales (before tax) of the last four full weeks that had sales. Null when Clover cannot be read fully. */
export async function usualSales(mid: string, today = localDate()): Promise<{ cents: number; weeks: number; byDay: number[] } | null> {
  const totals: number[] = [];
  // The same weekday of the weeks that had sales, Monday first.
  const days = Array.from({ length: 7 }, () => 0);
  for (let back = 1; back <= 4; back++) {
    const w = weekOf(today, -back);
    await pace(mid);
    const r = await cloverGetAll<any>(mid, mpath(mid, '/payments'), { filter: [`createdTime>=${localDayRange(w.from)[0]}`, `createdTime<${localDayRange(w.to)[1]}`] }, CAP);
    if (!r.ok || r.items.length >= CAP) return null;
    const start = localDayRange(w.from)[0]; const end = localDayRange(w.to)[1];
    const total = r.items.filter((p) => (!p.result || p.result === 'SUCCESS') && Number(p.createdTime) >= start && Number(p.createdTime) < end).reduce((t, p) => t + (Number(p.amount) || 0) - (Number(p.taxAmount) || 0), 0);
    if (total > 0) {
      totals.push(total);
      for (let i = 0; i < 7; i++) {
        const date = new Date(Date.parse(`${w.from}T12:00:00Z`) + i * 86400_000).toISOString().slice(0, 10);
        const [from, to] = localDayRange(date);
        days[i] += r.items.filter((p) => (!p.result || p.result === 'SUCCESS') && Number(p.createdTime) >= from && Number(p.createdTime) < to).reduce((t, p) => t + (Number(p.amount) || 0) - (Number(p.taxAmount) || 0), 0);
      }
    }
  }
  return { cents: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0, weeks: totals.length, byDay: days.map((d) => (totals.length ? Math.round(d / totals.length) : 0)) };
}
