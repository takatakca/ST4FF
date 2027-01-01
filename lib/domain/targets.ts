// The share of sales the business aims for (labour target), and who is heading over the weekly hours threshold before
// it happens. Reminders only.
import { getStore } from '../core/store';
import { plannedLength, type Planned } from './staff';
import { breakMinutes, presentMinutes, startsAt, type Punch } from './timeclock';

const key = (mid: string) => `m:${mid}:st4ff:labour-target`;
export const labourTarget = async (mid: string) => (await getStore().getKv<number>(key(mid))) ?? 0;
export async function saveLabourTarget(mid: string, value: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = String(value ?? '').trim().replace(',', '.');
  if (!/^\d{1,2}(\.\d)?$/.test(s)) return { ok: false, error: 'Target: 0 to 99 %.' };
  await getStore().setKv(key(mid), Number(s));
  return { ok: true };
}

/** Hours punched this week (breaks not counted) plus the planned shifts still to come, for those at or over 90 % of the
 *  threshold. Whether a break is paid is not decided here. */
export function nearThreshold(week: { from: string; to: string }, planned: Planned[], punches: Punch[], threshold: number, now = Date.now()): Array<{ employeeId: string; done: number; coming: number }> {
  const inside = (d: string) => d >= week.from && d <= week.to;
  const by = new Map<string, { employeeId: string; done: number; coming: number }>();
  const row = (id: string) => by.get(id) ?? by.set(id, { employeeId: id, done: 0, coming: 0 }).get(id)!;
  for (const p of punches.filter((x) => inside(x.date))) row(p.employeeId).done += (presentMinutes(p, now) - breakMinutes(p, now)) / 60;
  for (const s of planned.filter((x) => inside(x.date) && startsAt(x) > now)) row(s.employeeId).coming += plannedLength(s);
  return [...by.values()].filter((r) => r.done > 0 && r.done + r.coming >= threshold * 0.9).sort((a, b) => b.done + b.coming - a.done - a.coming);
}
