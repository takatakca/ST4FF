// Premium — what a person says about their own week: which days, and between which hours. No reason is asked or kept.
// It only warns the person building the schedule; it blocks nothing.
import { unreadable } from './plain-values';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { listAll } from './all';

export const AVAILABILITY = 'availability';
/** Monday first. `from`/`to` empty = the whole day. */
export interface Day { on: boolean; from: string; to: string }
export interface Availability { employeeId: string; days: Day[] }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const weekday = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;

export async function listAvailability(mid: string): Promise<Map<string, Day[]>> {
  return new Map((await listAll<Availability>(AVAILABILITY, { merchantId: mid })).map((d) => [d.data.employeeId, d.data.days]));
}

export async function saveAvailability(mid: string, me: string, days: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  if (!Array.isArray(days) || days.length !== 7) return { ok: false, error: 'Give the seven days.' };
  const clean: Day[] = [];
  for (const d of days as Array<Partial<Day>>) {
    if (d && unreadable(d, ['from', 'to'])) return { ok: false, error: 'Times must be HH:MM.' };
    const on = d?.on === true; const from = on ? String(d.from ?? '') : ''; const to = on ? String(d.to ?? '') : '';
    if ((from && !TIME.test(from)) || (to && !TIME.test(to))) return { ok: false, error: 'Times must be HH:MM.' };
    if (from && to && from >= to) return { ok: false, error: 'The end time must be after the start time.' };
    clean.push({ on, from, to });
  }
  await getStore().put(AVAILABILITY, `${mid}:${me}`, mid, { employeeId: me, days: clean });
  return { ok: true };
}

/** Does this shift fall outside what the person said? Nothing said = nothing to report. */
export function outside(days: Day[] | undefined, shift: { date: string; start: string; end: string }): boolean {
  const d = days?.[weekday(shift.date)];
  if (!d) return false;
  if (!d.on) return true;
  const overnight = shift.end <= shift.start;
  return (!!d.from && shift.start < d.from) || (!!d.to && (overnight || shift.end > d.to));
}
