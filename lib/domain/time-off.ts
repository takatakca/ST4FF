// Premium — time off asked by the person themself: dates only. A manager approves (it becomes an ordinary time off
// entry) or refuses.
import { queued } from './queued';
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { addLeave, listLeave, MAX_DAYS } from './leave';

export const REQUESTS = 'leave_requests';
export type RequestState = 'asked' | 'approved' | 'refused' | 'cancelled';
export interface LeaveRequest { id: string; employeeId: string; from: string; to: string; state: RequestState; at: string }
type Result = { ok: true; request: LeaveRequest } | { ok: false; error: string };
const no = (error: string): Result => ({ ok: false, error });
const day = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? d.getTime() : null;
};

export async function listRequests(mid: string): Promise<LeaveRequest[]> {
  return (await listAll<LeaveRequest>(REQUESTS, { merchantId: mid })).map((d) => d.data).sort((a, b) => a.from.localeCompare(b.from));
}
const put = async (mid: string, r: LeaveRequest) => { await getStore().put(REQUESTS, r.id, mid, r, r.at); return r; };

async function askLeave_(mid: string, me: string, input: { from?: unknown; to?: unknown }): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const from = String(input.from ?? ''); const to = String(input.to || input.from || '');
  const a = day(from); const b = day(to);
  if (a === null || b === null || b < a) return no('Dates are not valid (the end cannot be before the start).');
  if (from < localDate()) return no('Ask for today or a later date.');
  if ((b - a) / 86400_000 >= MAX_DAYS) return no(`One entry covers at most ${MAX_DAYS} days.`);
  const hits = (x: { employeeId: string; from: string; to: string }) => x.employeeId === me && x.from <= to && from <= x.to;
  if ((await listLeave(mid)).some(hits) || (await listRequests(mid)).some((r) => r.state === 'asked' && hits(r))) return no('You already have time off or a request on some of these days.');
  return { ok: true, request: await put(mid, { id: crypto.randomUUID(), employeeId: me, from, to, state: 'asked', at: new Date().toISOString() }) };
}

async function find(mid: string, id: string) {
  const d = await getStore().get<LeaveRequest>(REQUESTS, id);
  return d && d.merchantId === mid ? d.data : null;
}

async function cancelLeaveRequest_(mid: string, me: string, id: string): Promise<Result> {
  const r = await find(mid, id);
  if (!r || r.employeeId !== me) return no('Not found');
  if (r.state !== 'asked') return no('This request has already been answered.');
  return { ok: true, request: await put(mid, { ...r, state: 'cancelled' }) };
}

async function decideLeave_(mid: string, id: string, approve: boolean, dry = false, pre?: Parameters<typeof addLeave>[3]): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return no('This merchant is read-only.');
  const r = await find(mid, id);
  if (!r) return no('Not found');
  if (r.state !== 'asked') return no('This request has already been answered.');
  if (approve) { const added = await addLeave(mid, r, dry, pre); if (!added.ok) return no(added.error); }
  if (dry) return { ok: true, request: r };
  return { ok: true, request: await put(mid, { ...r, state: approve ? 'approved' : 'refused' }) };
}

export async function sweepRequests(now = Date.now()): Promise<number> {
  const limit = localDate(now - 30 * 86400_000);
  let removed = 0;
  for (const d of await getStore().list<LeaveRequest>(REQUESTS, { until: new Date(now - 30 * 86400_000).toISOString(), limit: 2000 })) {
    if (d.data.to < limit) { await getStore().remove(REQUESTS, d.id); removed++; }
  }
  return removed;
}

export const askLeave = queued('leave', askLeave_);
export const cancelLeaveRequest = queued('leave', cancelLeaveRequest_);
export const decideLeave = queued('leave', decideLeave_);
export const checkLeaveApproval = (mid: string, id: string, pre?: Parameters<typeof addLeave>[3]) => decideLeave_(mid, id, true, true, pre);
