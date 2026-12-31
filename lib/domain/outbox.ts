// VIP — the send queue for alerts, ready for a channel that is not chosen yet. No provider, no address, no secret.
// Every alert written to the log is queued. Sending stays "not connected" until `send` below is replaced by a real
// channel; nothing leaves the app. Only the alert kind, date and Clover employee ID are kept, 90 days.
import { listAll } from './all';
import { getStore } from '../core/store';
import type { Kind } from './journal';

export type State = 'pending' | 'failed' | 'sent' | 'cancelled';
export interface Item { id: string; kind: Kind; employeeId: string; date: string; state: State; attempts: number; reason: 'not_connected' | null; at: string; updatedAt: string }
export const OUTBOX = 'alert_outbox';
export const KEEP_DAYS = 90;

/** The one place a real channel plugs in. Today there is none. */
export async function send(_item: Item): Promise<{ ok: true } | { ok: false; reason: 'not_connected' }> {
  return { ok: false, reason: 'not_connected' };
}

export async function queue(mid: string, id: string, e: { kind: Kind; employeeId: string; date: string }): Promise<void> {
  const full = `${mid}:${id}`;
  if (await getStore().get(OUTBOX, full)) return;
  const at = new Date().toISOString();
  await getStore().put<Item>(OUTBOX, full, mid, { id: full, kind: e.kind, employeeId: e.employeeId, date: e.date, state: 'pending', attempts: 0, reason: null, at, updatedAt: at }, at);
}

export async function listOutbox(mid: string): Promise<Item[]> {
  const since = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString();
  return (await listAll<Item>(OUTBOX, { merchantId: mid, since })).map((d) => d.data);
}

/** retry: try to send a waiting or failed item. cancel: drop it from the queue (kept as cancelled). */
export async function act(mid: string, id: string, what: 'retry' | 'cancel'): Promise<Item | null> {
  const d = await getStore().get<Item>(OUTBOX, id);
  if (!d || d.merchantId !== mid || d.data.state === 'sent' || d.data.state === 'cancelled') return null;
  let next: Item = { ...d.data, updatedAt: new Date().toISOString() };
  if (what === 'cancel') next = { ...next, state: 'cancelled', reason: null };
  else {
    const r = await send(d.data);
    next = { ...next, attempts: d.data.attempts + 1, state: r.ok ? 'sent' : 'failed', reason: r.ok ? null : r.reason };
  }
  await getStore().put<Item>(OUTBOX, id, mid, next, d.at);
  return next;
}

export async function sweepOutbox(now = Date.now()): Promise<number> {
  const old = await getStore().list<Item>(OUTBOX, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 2000 });
  for (const d of old) await getStore().remove(OUTBOX, d.id);
  return old.length;
}
