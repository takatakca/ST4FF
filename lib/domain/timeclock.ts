// Premium — ST4FF's own time clock: arrival, break, departure, and a manager's correction that keeps what was there.
// These punches are NOT the hours of the week, cost or payroll screens, which keep reading Clover. Nothing here
// computes pay: presence and break are shown as recorded, nothing is deducted or rounded.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { employees, type Planned } from './staff';
import { nextDay, wallTime } from './wall';

export const PUNCHES = 'punches';
export interface Break { from: number; to: number | null }
export interface Punch { id: string; employeeId: string; date: string; in: number; out: number | null; breaks: Break[]; history: Array<{ by: string; at: string; before: { in: number; out: number | null; breaks: Break[] } | null }> }
export type Action = 'in' | 'break' | 'resume' | 'out';
type Result = { ok: true; punch: Punch } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });

export async function listPunches(mid: string): Promise<Punch[]> {
  return (await listAll<Punch>(PUNCHES, { merchantId: mid })).map((d) => d.data).sort((a, b) => a.in - b.in);
}
const put = async (mid: string, p: Punch) => { await getStore().put(PUNCHES, p.id, mid, p, new Date(p.in).toISOString()); return p; };

export const onBreak = (p: Punch) => p.breaks.some((b) => b.to === null);
export const breakMinutes = (p: Punch, now = Date.now()) => Math.round(p.breaks.reduce((t, b) => t + ((b.to ?? p.out ?? now) - b.from), 0) / 60_000);
export const presentMinutes = (p: Punch, now = Date.now()) => Math.round(((p.out ?? now) - p.in) / 60_000);

// One step at a time for a person: two taps that cross must not open two punches.
const busy = new Set<string>();

export async function clock(mid: string, me: string, action: Action, now = Date.now()): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const key = `${mid}:${me}`;
  if (busy.has(key)) return no('Already being recorded.');
  busy.add(key);
  try {
    const open = (await listPunches(mid)).filter((p) => p.employeeId === me && p.out === null).pop();
    if (action === 'in') {
      if (open) return no('You are already clocked in.');
      return { ok: true, punch: await put(mid, { id: crypto.randomUUID(), employeeId: me, date: localDate(now), in: now, out: null, breaks: [], history: [] }) };
    }
    if (!open) return no('You are not clocked in.');
    if (action === 'break') return onBreak(open) ? no('You are already on a break.') : { ok: true, punch: await put(mid, { ...open, breaks: [...open.breaks, { from: now, to: null }] }) };
    if (action === 'resume') return !onBreak(open) ? no('You are not on a break.') : { ok: true, punch: await put(mid, { ...open, breaks: open.breaks.map((b) => (b.to === null ? { ...b, to: now } : b)) }) };
    return { ok: true, punch: await put(mid, { ...open, out: now, breaks: open.breaks.map((b) => (b.to === null ? { ...b, to: now } : b)) }) };
  } finally { busy.delete(key); }
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const at = (date: string, time: string) => { const [h, m] = time.split(':').map(Number); return wallTime(date, h * 60 + m); };

/** A manager writes or fixes a punch. Hours are the business's local time; an end at or before the start is the next day. */
export async function correct(mid: string, by: string, input: { punch?: unknown; employeeId?: unknown; date?: unknown; in?: unknown; out?: unknown; breakFrom?: unknown; breakTo?: unknown }, now = Date.now()): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const all = await listPunches(mid);
  const id = String(input.punch ?? '');
  const old = id ? all.find((p) => p.id === id) ?? null : null;
  if (id && !old) return no('Not found');
  const employeeId = old?.employeeId ?? String(input.employeeId ?? '');
  const date = old?.date ?? String(input.date ?? '');
  if (!employeeId) return no('Choose an employee.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T12:00:00Z`))) return no('Date is not valid.');
  const times = ['in', 'out', 'breakFrom', 'breakTo'].map((k) => String((input as Record<string, unknown>)[k] ?? '').trim());
  if (times.some((x) => x && !TIME.test(x))) return no('Times must be HH:MM.');
  const [tin, tout, bfrom, bto] = times;
  if (!tin) return no('Give the arrival time.');
  const start = at(date, tin);
  const end = tout ? (at(date, tout) <= start ? at(nextDay(date), tout) : at(date, tout)) : null;
  if (start > now || (end ?? 0) > now) return no('A punch cannot be in the future.');
  if (end !== null && end - start > 24 * 3_600_000) return no('A punch cannot be longer than 24 hours.');
  if (!!bfrom !== !!bto) return no('Give both ends of the break, or neither.');
  const inside = (t: number) => t >= start && t <= (end ?? now);
  let breaks = (old?.breaks ?? []).filter((b) => inside(b.from) && b.to !== null && inside(b.to));
  if (bfrom) {
    const from = at(date, bfrom) < start ? at(nextDay(date), bfrom) : at(date, bfrom);
    const to = at(date, bto) < from ? at(nextDay(date), bto) : at(date, bto);
    if (!inside(from) || !inside(to) || to <= from) return no('The break must be inside the punch.');
    breaks = [{ from, to }];
  }
  if (all.some((p) => p.id !== old?.id && p.employeeId === employeeId && p.in < (end ?? now) && start < (p.out ?? now))) return no('This overlaps another punch of this person.');
  if (!old) {
    const roster = await employees(mid);
    if (!roster.ok) return no(roster.error);
    if (!roster.list.some((e) => e.id === employeeId)) return no('Employee is not active in Clover.');
  }
  const history = [...(old?.history ?? []), { by, at: new Date(now).toISOString(), before: old ? { in: old.in, out: old.out, breaks: old.breaks } : null }];
  return { ok: true, punch: await put(mid, { id: old?.id ?? crypto.randomUUID(), employeeId, date, in: start, out: end, breaks, history }) };
}

/** Minutes between the punch and the planned shift of that day whose start is closest. Positive = later. */
export function gap(p: Punch, planned: Planned[]): { shift: Planned; start: number; end: number | null } | null {
  const mine = planned.filter((s) => s.employeeId === p.employeeId && s.date === p.date);
  if (!mine.length) return null;
  const starts = (s: Planned) => at(s.date, s.start);
  const shift = mine.reduce((a, b) => (Math.abs(starts(b) - p.in) < Math.abs(starts(a) - p.in) ? b : a));
  const endAt = shift.end <= shift.start ? at(nextDay(shift.date), shift.end) : at(shift.date, shift.end);
  return { shift, start: Math.round((p.in - starts(shift)) / 60_000), end: p.out === null ? null : Math.round((p.out - endAt) / 60_000) };
}

export const startsAt = (s: Planned) => at(s.date, s.start);
