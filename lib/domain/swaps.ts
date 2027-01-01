// Premium — shift swaps: a person offers one of their planned shifts to a colleague, the colleague accepts, a manager
// approves, and only then the schedule changes. Identifiers, date and times only: no reason is asked or kept.
import { places } from './places';
import { queued } from './queued';
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { listLeave, onLeave } from './leave';
import { employees, listPlanned, PLANNED, plannedLength, type Planned } from './staff';

export const SWAPS = 'swaps';
export type SwapState = 'asked' | 'accepted' | 'approved' | 'refused' | 'declined' | 'cancelled';
export interface Swap { id: string; shiftId: string; from: string; to: string; date: string; start: string; end: string; state: SwapState; at: string }
export const OPEN: SwapState[] = ['asked', 'accepted'];
const KEEP_DAYS = 30;
type Result = { ok: true; swap: Swap; onLeave?: boolean } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });

export async function listSwaps(mid: string): Promise<Swap[]> {
  return (await listAll<Swap>(SWAPS, { merchantId: mid })).map((d) => d.data).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
}

const put = async (mid: string, swap: Swap) => { await getStore().put(SWAPS, swap.id, mid, swap, swap.at); return swap; };

async function find(mid: string, id: string): Promise<Swap | null> {
  const d = await getStore().get<Swap>(SWAPS, id);
  return d && d.merchantId === mid ? d.data : null;
}

/** The shift a request is about, only if it is still that person's, at those hours. */
async function stillPlanned(mid: string, s: Pick<Swap, 'shiftId' | 'from' | 'date' | 'start' | 'end'>): Promise<Planned | null> {
  const d = await getStore().get<Planned>(PLANNED, s.shiftId);
  const p = d && d.merchantId === mid ? d.data : null;
  return p && p.employeeId === s.from && p.date === s.date && p.start === s.start && p.end === s.end ? p : null;
}

async function askSwap_(mid: string, me: string, input: { shiftId?: unknown; to?: unknown }): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const shiftId = String(input.shiftId ?? ''); const to = String(input.to ?? '');
  if (!shiftId) return no('Choose a shift.');
  if (!to) return no('Choose a colleague.');
  const d = await getStore().get<Planned>(PLANNED, shiftId);
  const shift = d && d.merchantId === mid ? d.data : null;
  if (!shift || shift.employeeId !== me) return no('This shift is not yours.');
  if (shift.date < localDate()) return no('This shift is in the past.');
  if (to === me) return no('Choose a colleague.');
  const roster = await employees(mid);
  if (!roster.ok) return no(roster.error);
  if (!roster.list.some((e) => e.id === to)) return no('Employee is not active in Clover.');
  if ((await listSwaps(mid)).some((s) => s.shiftId === shiftId && OPEN.includes(s.state))) return no('A swap is already waiting for this shift.');
  return { ok: true, swap: await put(mid, { id: crypto.randomUUID(), shiftId, from: me, to, date: shift.date, start: shift.start, end: shift.end, state: 'asked', at: new Date().toISOString() }) };
}

/** The colleague answers, or the person who asked takes it back. */
async function answerSwap_(mid: string, me: string, id: string, answer: 'accept' | 'decline' | 'cancel', dry = false): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const s = await find(mid, id);
  if (!s || (answer === 'cancel' ? s.from !== me : s.to !== me)) return no('Not found');
  if (answer === 'cancel' ? !OPEN.includes(s.state) : s.state !== 'asked') return no('This request has already been answered.');
  if (answer === 'accept' && !(await stillPlanned(mid, s))) return no('The shift has changed since this request: ask again.');
  if (dry) return { ok: true, swap: s };
  return { ok: true, swap: await put(mid, { ...s, state: answer === 'accept' ? 'accepted' : answer === 'decline' ? 'declined' : 'cancelled' }) };
}

const overlaps = (a: Pick<Planned, 'date' | 'start' | 'end'>, b: Pick<Planned, 'date' | 'start' | 'end'>) => {
  const span = (p: typeof a) => { const [h, m] = p.start.split(':').map(Number); const from = Date.parse(`${p.date}T00:00:00Z`) + (h * 60 + m) * 60_000; return [from, from + plannedLength({ start: p.start, end: p.end }) * 3_600_000]; };
  const [x1, x2] = span(a); const [y1, y2] = span(b);
  return x1 < y2 && y1 < x2;
};

/** The manager decides: approving moves the planned shift to the colleague. */
async function decideSwap_(mid: string, id: string, approve: boolean, dry = false, pre?: Awaited<ReturnType<typeof employees>>): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const s = await find(mid, id);
  if (!s) return no('Not found');
  if (s.state !== 'accepted') return no(s.state === 'asked' ? 'The colleague has not accepted yet.' : 'This request has already been answered.');
  if (!approve) return { ok: true, swap: await put(mid, { ...s, state: 'refused' }) };
  const shift = await stillPlanned(mid, s);
  if (!shift) return no('The shift has changed since this request: ask again.');
  const roster = pre ?? await employees(mid);
  if (!roster.ok) return no(roster.error);
  if (!roster.list.some((e) => e.id === s.to)) return no('Employee is not active in Clover.');
  const day = Date.parse(`${s.date}T12:00:00Z`); const near = (k: number) => new Date(day + k * 86400_000).toISOString().slice(0, 10);
  if ((await listPlanned(mid, near(-1), near(1))).some((p) => p.employeeId === s.to && p.id !== shift.id && overlaps(p, shift))) return no('The colleague already has a shift at that time.');
  // A check only: every refusal above is the one the approval would get.
  if (dry) return { ok: true, swap: s };
  // The shift stays where it was offered: one with no location of its own must not move to the colleague's usual one.
  const usual = shift.locationId || (await places(mid)).home[shift.employeeId];
  await getStore().put(PLANNED, shift.id, mid, { ...shift, employeeId: s.to, ...(usual ? { locationId: usual } : {}) }, new Date(day).toISOString());
  return { ok: true, swap: await put(mid, { ...s, state: 'approved' }), onLeave: onLeave(await listLeave(mid), s.to, s.date) };
}

export async function sweepSwaps(now = Date.now()): Promise<number> {
  const limit = localDate(now - KEEP_DAYS * 86400_000);
  let removed = 0;
  for (const d of await getStore().list<Swap>(SWAPS, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 2000 })) {
    if (d.data.date < limit) { await getStore().remove(SWAPS, d.id); removed++; }
  }
  return removed;
}

export const askSwap = queued('swaps', askSwap_);
export const answerSwap = queued('swaps', answerSwap_);
export const decideSwap = queued('swaps', decideSwap_);
export const checkAccept = (mid: string, me: string, id: string) => answerSwap_(mid, me, id, 'accept', true);
export const checkSwapApproval = (mid: string, id: string, pre?: Awaited<ReturnType<typeof employees>>) => decideSwap_(mid, id, true, true, pre);

/** Accepting is allowed with a shift at that time, but the manager could not approve it: said before « Accepter ». */
export async function busyAt(mid: string, s: Swap): Promise<boolean> {
  const day = Date.parse(`${s.date}T12:00:00Z`); const near = (k: number) => new Date(day + k * 86400_000).toISOString().slice(0, 10);
  return (await listPlanned(mid, near(-1), near(1))).some((p) => p.employeeId === s.to && p.id !== s.shiftId && overlaps(p, s));
}
