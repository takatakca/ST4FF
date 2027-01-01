// Premium — open shifts: a manager offers hours to the team, one person asks for them, the manager approves.
import { readPause, type Pause } from './planned-pause';
import { listLocations } from './locations';
import { queued } from './queued';
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { employees, listPlanned, PLANNED, plannedLength, type Planned } from './staff';

export const OPEN_SHIFTS = 'open_shifts';
export interface OpenShift { id: string; date: string; start: string; end: string; claimedBy: string | null; locationId?: string; pause?: Pause }
type Result = { ok: true; shift: OpenShift } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function listOpenShifts(mid: string, from = localDate()): Promise<OpenShift[]> {
  return (await listAll<OpenShift>(OPEN_SHIFTS, { merchantId: mid })).map((d) => d.data).filter((s) => s.date >= from).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
}
const put = async (mid: string, s: OpenShift) => { await getStore().put(OPEN_SHIFTS, s.id, mid, s, new Date(`${s.date}T12:00:00Z`).toISOString()); return s; };
async function find(mid: string, id: string) {
  const d = await getStore().get<OpenShift>(OPEN_SHIFTS, id);
  return d && d.merchantId === mid ? d.data : null;
}

export async function publishShift(mid: string, input: { date?: unknown; start?: unknown; end?: unknown; locationId?: unknown; pauseFrom?: unknown; pauseMinutes?: unknown }): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const date = String(input.date ?? ''); const start = String(input.start ?? '').trim(); const end = String(input.end ?? '').trim();
  const d = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date || date < localDate()) return no('Date is not valid.');
  if (!TIME.test(start) || !TIME.test(end)) return no('Times must be HH:MM.');
  if (start === end) return no('The end time must differ from the start time.');
  if (plannedLength({ start, end }) > 16) return no('A shift cannot be longer than 16 hours.');
  const planned = readPause({ start, end }, input.pauseFrom, input.pauseMinutes);
  if (!planned.ok) return no(planned.error);
  // Optional: none means the usual location of whoever takes it.
  const locationId = input.locationId === undefined || input.locationId === '' ? '' : String(input.locationId);
  if (locationId && !(await listLocations(mid)).some((l) => l.id === locationId)) return no('Choose a location.');
  return { ok: true, shift: await put(mid, { id: crypto.randomUUID(), date, start, end, claimedBy: null, ...(locationId ? { locationId } : {}), ...(planned.pause ? { pause: planned.pause } : {}) }) };
}

async function claimShift_(mid: string, me: string, id: string, take: boolean, dry = false): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const s = await find(mid, id);
  if (!s || s.date < localDate()) return no('Not found');
  if (take && s.claimedBy && s.claimedBy !== me) return no('Someone else has already asked for this shift.');
  if (!take && s.claimedBy !== me) return no('Not found');
  if (dry) return { ok: true, shift: s };
  return { ok: true, shift: await put(mid, { ...s, claimedBy: take ? me : null }) };
}

const span = (p: { date: string; start: string; end: string }) => {
  const [h, m] = p.start.split(':').map(Number);
  const from = Date.parse(`${p.date}T00:00:00Z`) + (h * 60 + m) * 60_000;
  return [from, from + plannedLength({ start: p.start, end: p.end }) * 3_600_000];
};

/** Approve: the hours become a planned shift of the person who asked. Refuse: the shift is open again. */
async function decideShift_(mid: string, id: string, approve: boolean, dry = false, pre?: Awaited<ReturnType<typeof employees>>): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const s = await find(mid, id);
  if (!s) return no('Not found');
  if (!s.claimedBy) return no('Nobody has asked for this shift yet.');
  if (!approve) return { ok: true, shift: await put(mid, { ...s, claimedBy: null }) };
  const roster = pre ?? await employees(mid);
  if (!roster.ok) return no(roster.error);
  if (!roster.list.some((e) => e.id === s.claimedBy)) return no('Employee is not active in Clover.');
  const day = Date.parse(`${s.date}T12:00:00Z`); const near = (k: number) => new Date(day + k * 86400_000).toISOString().slice(0, 10);
  const [a, b] = span(s);
  if ((await listPlanned(mid, near(-1), near(1))).some((p) => { const [x, y] = span(p); return p.employeeId === s.claimedBy && x < b && a < y; })) return no('The colleague already has a shift at that time.');
  // A check only: every refusal above is the one the approval would get.
  if (dry) return { ok: true, shift: s };
  const planned: Planned = { id: s.id, employeeId: s.claimedBy, date: s.date, start: s.start, end: s.end, ...(s.locationId ? { locationId: s.locationId } : {}), ...(s.pause ? { pause: s.pause } : {}) };
  await getStore().put(PLANNED, planned.id, mid, planned, new Date(day).toISOString());
  await getStore().remove(OPEN_SHIFTS, s.id);
  return { ok: true, shift: s };
}

async function removeOpenShift_(mid: string, id: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid) || !(await find(mid, id))) return false;
  await getStore().remove(OPEN_SHIFTS, id);
  return true;
}

export const claimShift = queued('open', claimShift_);
export const checkClaim = (mid: string, me: string, id: string) => claimShift_(mid, me, id, true, true);
export const decideShift = queued('open', decideShift_);
export const checkApproval = (mid: string, id: string, pre?: Awaited<ReturnType<typeof employees>>) => decideShift_(mid, id, true, true, pre);
export const removeOpenShift = queued('open', removeOpenShift_);
