// VIP — the alert log shown on screen: what was detected, when, and whether someone has seen it. Also the list of
// send channels and their real state. Only Clover employee IDs are stored; names are read from Clover when shown.
// Entries are kept 90 days.
import { listAll } from './all';
import { getStore } from '../core/store';
import { suiteConfig } from '../suite';
import { getRules } from './rules';
import { queue } from './outbox';
import type { Alert } from './staff';

export type Kind = Alert['kind'] | 'employee' | 'reminder' | 'onboarding';
export interface Entry { id: string; kind: Kind; employeeId: string; date: string; minutes: number | null; change: string | null; seenAt: string | null; at: string }
// Reminders only pass through the outbox: they are not an alert one can switch off here.
export type Watched = Exclude<Kind, 'reminder' | 'onboarding'>;
export type Watch = Record<Watched, boolean>;

export const JOURNAL = 'alert_log';
export const KEEP_DAYS = 90;
export const DEFAULT_WATCH: Watch = { open: true, late: true, break: true, employee: true };
const watchKey = (mid: string) => `m:${mid}:st4ff:watch`;

export async function getWatch(mid: string): Promise<Watch> {
  return { ...DEFAULT_WATCH, ...((await getStore().getKv<Partial<Watch>>(watchKey(mid))) ?? {}) };
}

export async function saveWatch(mid: string, input: Record<string, unknown>): Promise<Watch> {
  const next = await getWatch(mid);
  for (const k of Object.keys(DEFAULT_WATCH) as Watched[]) if (input[k] === '0' || input[k] === '1') next[k] = input[k] === '1';
  await getStore().setKv(watchKey(mid), next);
  return next;
}

async function add(mid: string, id: string, e: Omit<Entry, 'id' | 'seenAt' | 'at'>): Promise<boolean> {
  const full = `${mid}:${id}`;
  if (await getStore().get(JOURNAL, full)) return false;
  const at = new Date().toISOString();
  await getStore().put<Entry>(JOURNAL, full, mid, { ...e, id: full, seenAt: null, at }, at);
  await queue(mid, id, e);
  return true;
}

/** Keep the alerts of the kinds the merchant watches; one line per employee, kind and day. */
export async function recordAlerts(mid: string, alerts: Alert[]): Promise<number> {
  const watch = await getWatch(mid);
  let added = 0;
  for (const a of alerts) {
    if (!watch[a.kind]) continue;
    if (await add(mid, `${a.kind}:${a.employeeId}:${a.date}`, { kind: a.kind, employeeId: a.employeeId, date: a.date, minutes: a.minutes, change: null })) added++;
  }
  return added;
}

/** A Clover employee webhook (E): added, changed or removed. */
export async function recordEmployeeChange(mid: string, employeeId: string, change: string, date: string, ts: number | null): Promise<boolean> {
  if (!/^[A-Z0-9]{8,20}$/.test(employeeId) || !(await getWatch(mid)).employee) return false;
  return add(mid, `employee:${employeeId}:${change}:${ts ?? date}`, { kind: 'employee', employeeId, date, minutes: null, change });
}

export async function listEntries(mid: string): Promise<Entry[]> {
  const since = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString();
  return (await listAll<Entry>(JOURNAL, { merchantId: mid, since })).map((d) => d.data);
}

export async function markSeen(mid: string, id: string): Promise<boolean> {
  const d = await getStore().get<Entry>(JOURNAL, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().put<Entry>(JOURNAL, id, mid, { ...d.data, seenAt: d.data.seenAt ?? new Date().toISOString() }, d.at);
  return true;
}

export async function sweepJournal(now = Date.now()): Promise<number> {
  const old = await getStore().list<Entry>(JOURNAL, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 2000 });
  for (const d of old) await getStore().remove(JOURNAL, d.id);
  return old.length;
}

export type ChannelState = 'active' | 'off' | 'missing';
/** Where an alert can go today. E-mail and SMS have no provider in this app: they send nothing. */
export async function channels(mid: string): Promise<Array<{ key: 'screen' | 'suite' | 'email' | 'sms'; state: ChannelState }>> {
  const suite: ChannelState = !suiteConfig() ? 'missing' : (await getRules(mid)).notify === 1 ? 'active' : 'off';
  return [{ key: 'screen', state: 'active' }, { key: 'suite', state: suite }, { key: 'email', state: 'missing' }, { key: 'sms', state: 'missing' }];
}
