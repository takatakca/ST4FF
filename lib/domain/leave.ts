// Premium — time off entered by the manager: who and which dates, never a reason. It only warns when a shift is
// planned on those days; it blocks nothing. Entries are erased one year after they end.
import { listAll } from './all';
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { employees } from './staff';

export interface Leave { id: string; employeeId: string; from: string; to: string }
export const LEAVE = 'leave';
export const KEEP_DAYS = 365;
export const MAX_DAYS = 120;

const day = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? d.getTime() : null;
};

export async function listLeave(mid: string): Promise<Leave[]> {
  return (await listAll<Leave>(LEAVE, { merchantId: mid })).map((d) => d.data).sort((a, b) => a.from.localeCompare(b.from));
}

export const onLeave = (list: Leave[], employeeId: string, date: string) => list.some((l) => l.employeeId === employeeId && l.from <= date && date <= l.to);

export async function addLeave(mid: string, input: { employeeId?: unknown; from?: unknown; to?: unknown }, dry = false, pre?: Awaited<ReturnType<typeof employees>>): Promise<{ ok: true; leave: Leave } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const employeeId = String(input.employeeId ?? '').trim().toUpperCase();
  const from = String(input.from ?? ''); const to = String(input.to || input.from || '');
  const a = day(from); const b = day(to);
  if (a === null || b === null || b < a) return { ok: false, error: 'Dates are not valid (the end cannot be before the start).' };
  if ((b - a) / 86400_000 >= MAX_DAYS) return { ok: false, error: `One entry covers at most ${MAX_DAYS} days.` };
  if (!employeeId) return { ok: false, error: 'Choose an employee.' };
  const roster = pre ?? await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  if (!roster.list.some((e) => e.id === employeeId)) return { ok: false, error: 'Employee is not active in Clover.' };
  if ((await listLeave(mid)).some((l) => l.employeeId === employeeId && l.from <= to && from <= l.to)) return { ok: false, error: 'This employee already has time off on some of these days.' };
  const leave: Leave = { id: crypto.randomUUID(), employeeId, from, to };
  // A check only: every refusal above is the one the send would get.
  if (dry) return { ok: true, leave };
  await getStore().put(LEAVE, leave.id, mid, leave, new Date(`${from}T12:00:00Z`).toISOString());
  return { ok: true, leave };
}

export async function removeLeave(mid: string, id: string): Promise<boolean> {
  const d = await getStore().get<Leave>(LEAVE, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().remove(LEAVE, id);
  return true;
}

export async function sweepLeave(now = Date.now()): Promise<number> {
  const limit = localDate(now - KEEP_DAYS * 86400_000);
  let removed = 0;
  for (const d of await getStore().list<Leave>(LEAVE, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 2000 })) {
    if (d.data.to < limit) { await getStore().remove(LEAVE, d.id); removed++; }
  }
  return removed;
}

/** The requests still waiting for an answer that fall on these days: said while the schedule is built, nothing blocked. */
export const waitingOn = <T extends { employeeId: string; from: string; to: string; state: string }>(requests: T[], from: string, to: string, employeeId?: string): T[] =>
  requests.filter((r) => r.state === 'asked' && r.from <= to && from <= r.to && (!employeeId || r.employeeId === employeeId));
