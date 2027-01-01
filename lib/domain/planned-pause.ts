// A break planned inside a shift, and what the time clock recorded. Display only: nothing is deducted or added, and
// no rule says whether a break is due or paid.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { PLANNED, plannedLength, type Planned } from './staff';
import type { Punch } from './timeclock';
import { nextDay, wallTime } from './wall';

export interface Pause { from: string; minutes: number }
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Both empty: no break. Same limits wherever a break is planned. */
export function readPause(shift: { start: string; end: string }, from: unknown, minutes: unknown): { ok: true; pause?: Pause } | { ok: false; error: string } {
  const at = String(from ?? '').trim(); const length = String(minutes ?? '').trim();
  if (!at && !length) return { ok: true };
  if (!TIME.test(at)) return { ok: false, error: 'Times must be HH:MM.' };
  if (!/^\d{1,3}$/.test(length) || Number(length) < 5 || Number(length) > 180) return { ok: false, error: 'Break: 5 to 180 minutes.' };
  const offset = (mins(at) - mins(shift.start) + 1440) % 1440;
  if (offset + Number(length) > plannedLength({ start: shift.start, end: shift.end }) * 60) return { ok: false, error: 'The break must be inside the shift.' };
  return { ok: true, pause: { from: at, minutes: Number(length) } };
}

export async function setPause(mid: string, shiftId: unknown, from: unknown, minutes: unknown, dry = false): Promise<{ ok: true } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const d = await getStore().get<Planned>(PLANNED, String(shiftId ?? ''));
  if (!d || d.merchantId !== mid) return { ok: false, error: 'Choose a shift.' };
  const p = d.data;
  const read = readPause(p, from, minutes);
  if (!read.ok) return read;
  const pause = read.pause;
  if (dry) return { ok: true };
  await getStore().put(PLANNED, p.id, mid, { ...p, pause }, new Date(`${p.date}T12:00:00Z`).toISOString());
  return { ok: true };
}

export interface PauseGap { planned: Pause; taken: number; startedAt: number | null; late: number | null; missed: boolean }

/** What was planned against what was punched. `missed`: the planned break is over, the person is or was there, no break. */
export function pauseGap(shift: Planned, punch: Punch | undefined, now = Date.now()): PauseGap | null {
  if (!shift.pause) return null;
  const startDay = mins(shift.pause.from) < mins(shift.start) ? nextDay(shift.date) : shift.date;
  const due = wallTime(startDay, mins(shift.pause.from));
  const over = due + shift.pause.minutes * 60_000;
  const breaks = punch?.breaks ?? [];
  const taken = Math.round(breaks.reduce((t, b) => t + ((b.to ?? punch?.out ?? now) - b.from), 0) / 60_000);
  const first = breaks[0]?.from ?? null;
  return { planned: shift.pause, taken, startedAt: first, late: first === null ? null : Math.round((first - due) / 60_000), missed: !!punch && punch.in < over && now > over && breaks.length === 0 };
}
