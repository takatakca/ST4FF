// Premium — ST4FF's own time clock: arrival, break, departure, and a manager's correction that keeps what was there.
// These punches are NOT the hours of the week, cost or payroll screens, which keep reading Clover. Nothing here
// computes pay: presence and break are shown as recorded, nothing is deducted or rounded.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { listMerchants } from '../clover/oauth';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { employees, listPlanned, type Planned } from './staff';
import { clockRules } from './clock-rules';
import { approvalFor } from './early-approval';
import { published } from './publish';
import { nextDay, wallTime } from './wall';

export const PUNCHES = 'punches';
export interface Break { from: number; to: number | null }
export interface Punch { id: string; employeeId: string; date: string; in: number; out: number | null; breaks: Break[]; auto?: boolean; device?: Device; history: Array<{ by: string; at: string; before: { in: number; out: number | null; breaks: Break[] } | null }> }
/** The kind of device used to clock in, never its name or address. */
export type Device = 'phone' | 'tablet' | 'computer';
export function deviceOf(agent: string | null): Device | undefined {
  if (!agent) return undefined;
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(agent)) return 'tablet';
  return /Mobi|iPhone|Android/i.test(agent) ? 'phone' : 'computer';
}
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

export async function clock(mid: string, me: string, action: Action, now = Date.now(), device?: Device): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const key = `${mid}:${me}`;
  if (busy.has(key)) return no('Already being recorded.');
  busy.add(key);
  try {
    await closeForgotten(mid, now);
    const open = (await listPunches(mid)).filter((p) => p.employeeId === me && p.out === null).pop();
    if (action === 'in') {
      if (open) return no('You are already clocked in.');
      const early = await tooEarly(mid, me, now);
      if (early?.blocked) return no(`Too early: your shift starts at ${early.start}. Ask a manager to record your arrival if you are already working.`);
      return { ok: true, punch: await put(mid, { ...(device ? { device } : {}), id: crypto.randomUUID(), employeeId: me, date: localDate(now), in: now, out: null, breaks: [], history: [] }) };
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
export async function correct(mid: string, by: string, input: { punch?: unknown; employeeId?: unknown; date?: unknown; in?: unknown; out?: unknown; breakFrom?: unknown; breakTo?: unknown; dropBreak?: unknown }, now = Date.now(), dry = false): Promise<Result> {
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
  // The screen's form leaves an empty field out: when correcting a punch, that means « leave the departure as it is »,
  // not « the person is still here ». An empty text sent on purpose still reopens it.
  const kept = old && input.out === undefined ? old.out : undefined;
  const end = kept !== undefined ? kept : tout ? (at(date, tout) <= start ? at(nextDay(date), tout) : at(date, tout)) : null;
  if (kept != null && kept <= start) return no('The departure already punched is before this arrival: give the departure time.');
  if (start > now || (end ?? 0) > now) return no('A punch cannot be in the future.');
  if (end !== null && end - start > 24 * 3_600_000) return no('A punch cannot be longer than 24 hours.');
  if (!!bfrom !== !!bto) return no('Give both ends of the break, or neither.');
  const inside = (t: number) => t >= start && t <= (end ?? now);
  // The punched breaks stay. One still running goes on, or ends with the departure when there is one.
  const carried = (old?.breaks ?? []).map((b) => (b.to === null && end !== null ? { ...b, to: end } : b));
  const fits = (b: { from: number; to: number | null }) => inside(b.from) && (b.to === null || (b.to >= b.from && inside(b.to)));
  if (!bfrom && input.dropBreak !== '1' && !carried.every(fits)) return no('A punched break falls outside these hours: give the break again, or choose to remove it.');
  let breaks = carried.filter(fits);
  if (bfrom) {
    const from = at(date, bfrom) < start ? at(nextDay(date), bfrom) : at(date, bfrom);
    const to = at(date, bto) < from ? at(nextDay(date), bto) : at(date, bto);
    if (!inside(from) || !inside(to) || to <= from) return no('The break must be inside the punch.');
    breaks = [{ from, to }];
  }
  if (all.some((p) => p.id !== old?.id && p.employeeId === employeeId && p.in < (end ?? now) && start < (p.out ?? now))) return no('This overlaps another punch of this person.');
  // A check only: every refusal above is the one the send would get; nothing is read from Clover or written.
  if (dry) return { ok: true, punch: { id: old?.id ?? '', employeeId, date, in: start, out: end, breaks, history: old?.history ?? [] } };
  if (!old) {
    const roster = await employees(mid);
    if (!roster.ok) return no(roster.error);
    if (!roster.list.some((e) => e.id === employeeId)) return no('Employee is not active in Clover.');
  }
  const history = [...(old?.history ?? []), { by, at: new Date(now).toISOString(), before: old ? { in: old.in, out: old.out, breaks: old.breaks } : null }];
  // A manager's correction replaces the automatic time: nothing left to check.
  return { ok: true, punch: await put(mid, { id: old?.id ?? crypto.randomUUID(), employeeId, date, in: start, out: end, breaks, history }) };
}

/** An arrival before the planned shift by more than the tolerance, when the business chose to watch it. */
export async function tooEarly(mid: string, me: string, now = Date.now()): Promise<{ minutes: number; start: string; date: string; blocked: boolean; asked: 'asked' | 'approved' | 'refused' | null } | null> {
  const rules = await clockRules(mid);
  if (rules.early === 'off') return null;
  const today = localDate(now);
  const mine = published(await listPlanned(mid, dayBefore(today), nextDay(today))).filter((s) => s.employeeId === me);
  // The shift being arrived for: the first one that has not ended yet.
  const ends = (s: Planned) => (s.end <= s.start ? at(nextDay(s.date), s.end) : at(s.date, s.end));
  const shift = mine.filter((s) => ends(s) > now).sort((a, b) => at(a.date, a.start) - at(b.date, b.start))[0];
  if (!shift) return null;
  const minutes = Math.round((at(shift.date, shift.start) - now) / 60_000);
  if (minutes <= rules.tolerance) return null;
  const answer = rules.early === 'block' ? await approvalFor(mid, me, shift.date, shift.start) : null;
  if (answer?.state === 'approved') return null;
  return { minutes, start: shift.start, date: shift.date, blocked: rules.early === 'block', asked: answer?.state ?? null };
}

/** Close forgotten punches at the moment the chosen rule gives, flagged so that a manager checks the time. */
export async function closeForgotten(mid: string, now = Date.now()): Promise<number> {
  const rules = await clockRules(mid);
  if ((!rules.maxHours && !rules.afterEnd && !rules.closeAt) || readOnlyMerchants().has(mid)) return 0;
  const open = (await listPunches(mid)).filter((p) => p.out === null);
  if (!open.length) return 0;
  const planned = rules.afterEnd ? published(await listPlanned(mid, dayBefore(open[0].date), localDate(now))) : [];
  let closed = 0;
  for (const p of open) {
    const limits: number[] = [];
    if (rules.maxHours) limits.push(p.in + rules.maxHours * 3_600_000);
    const shift = rules.afterEnd ? gap(p, planned)?.shift : undefined;
    if (shift) limits.push((shift.end <= shift.start ? at(nextDay(shift.date), shift.end) : at(shift.date, shift.end)) + rules.afterEnd * 60_000);
    if (rules.closeAt) {
      // The first closing time after the arrival: the same day, or the next for a business open past midnight.
      const sameDay = at(p.date, rules.closeAt);
      limits.push((sameDay > p.in ? sameDay : at(nextDay(p.date), rules.closeAt)) + rules.closeMargin * 60_000);
    }
    // Never before the arrival or the last break touched: a punch cannot end before something it contains.
    const floor = Math.max(p.in, ...p.breaks.map((b) => b.to ?? b.from));
    if (!limits.length) continue;
    const out = Math.max(floor, Math.min(...limits));
    if (out > now) continue;
    const history = [...p.history, { by: 'Départ automatique / Automatic clock-out', at: new Date(now).toISOString(), before: { in: p.in, out: p.out, breaks: p.breaks } }];
    await put(mid, { ...p, out, auto: true, breaks: p.breaks.map((b) => (b.to === null ? { ...b, to: out } : b)), history });
    closed++;
  }
  return closed;
}

/** Scheduled task: the same for every merchant. */
export async function closeAllForgotten(now = Date.now()): Promise<number> {
  let closed = 0;
  for (const { merchantId } of await listMerchants()) closed += await closeForgotten(merchantId, now);
  return closed;
}

/** Minutes between the punch and the planned shift of that day whose start is closest. Positive = later. */
export function gap(p: Punch, planned: Planned[]): { shift: Planned; start: number; end: number | null } | null {
  const starts = (s: Planned) => at(s.date, s.start);
  // The day of the arrival, or a neighbouring day when the arrival falls inside that shift (from 6 h before it to its
  // end): 00:10 for a 23:30 shift is late for yesterday's shift, not a punch with no shift.
  const mine = planned.filter((s) => s.employeeId === p.employeeId && (s.date === p.date || ((s.date === nextDay(p.date) || nextDay(s.date) === p.date) && p.in >= starts(s) - 6 * 3_600_000 && p.in < endsAt(s))));
  if (!mine.length) return null;
  const shift = mine.reduce((a, b) => (Math.abs(starts(b) - p.in) < Math.abs(starts(a) - p.in) ? b : a));
  const endAt = endsAt(shift);
  return { shift, start: Math.round((p.in - starts(shift)) / 60_000), end: p.out === null ? null : Math.round((p.out - endAt) / 60_000) };
}

export const startsAt = (s: Planned) => at(s.date, s.start);
export const endsAt = (s: Planned) => (s.end <= s.start ? at(nextDay(s.date), s.end) : at(s.date, s.end));
export const dayBefore = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
