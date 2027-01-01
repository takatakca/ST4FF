// When early arrivals are blocked, the person can ask; a manager allows it for that shift. Nothing is punched for
// them: once allowed, they clock in themself.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';

export const APPROVALS = 'early_approvals';
export interface Approval { id: string; employeeId: string; date: string; start: string; state: 'asked' | 'approved' | 'refused'; at: string }

export async function listApprovals(mid: string, date = localDate()): Promise<Approval[]> {
  return (await listAll<Approval>(APPROVALS, { merchantId: mid })).map((d) => d.data).filter((a) => a.date >= date);
}
const id = (mid: string, employeeId: string, date: string, start: string) => `${mid}:${employeeId}:${date}:${start}`;
export async function approvalFor(mid: string, employeeId: string, date: string, start: string): Promise<Approval | null> {
  const d = await getStore().get<Approval>(APPROVALS, id(mid, employeeId, date, start));
  return d && d.merchantId === mid ? d.data : null;
}

export async function askApproval(mid: string, employeeId: string, shift: { date: string; start: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  if (await approvalFor(mid, employeeId, shift.date, shift.start)) return { ok: false, error: 'This request has already been answered.' };
  await getStore().put<Approval>(APPROVALS, id(mid, employeeId, shift.date, shift.start), mid, { id: crypto.randomUUID(), employeeId, date: shift.date, start: shift.start, state: 'asked', at: new Date().toISOString() });
  return { ok: true };
}

export async function decideApproval(mid: string, requestId: string, approve: boolean): Promise<boolean> {
  if (readOnlyMerchants().has(mid)) return false;
  const a = (await listApprovals(mid)).find((x) => x.id === requestId && x.state === 'asked');
  if (!a) return false;
  await getStore().put<Approval>(APPROVALS, id(mid, a.employeeId, a.date, a.start), mid, { ...a, state: approve ? 'approved' : 'refused' });
  return true;
}

/** True once somebody answered this request (or it is gone): there is nothing left to allow or refuse. */
export const answered = async (mid: string, requestId: string) => !(await listApprovals(mid)).some((x) => x.id === requestId && x.state === 'asked');

/** What a screen waiting on approvals shows: one's own answer, and for a manager the requests still to answer. */
export async function approvalStamp(mid: string, me: string, manager: boolean): Promise<string> {
  const all = await listApprovals(mid);
  const mine = all.filter((a) => a.employeeId === me).map((a) => `${a.id}:${a.state}`);
  const waiting = manager ? all.filter((a) => a.state === 'asked').map((a) => a.id) : [];
  return `${mine.sort().join(',')}|${waiting.sort().join(',')}`;
}
