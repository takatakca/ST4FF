// Premium — short notes from the manager to the team, read on the dashboard and on team devices. Kept 90 days.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';

export interface Message { id: string; text: string; author: string; at: string; to?: string[]; by?: string; file?: { name: string; type: 'image/png' | 'image/jpeg' | 'application/pdf'; size: number } }
export const MESSAGES = 'messages';
export const KEEP_DAYS = 90;
const MAX = 500;

export async function listMessages(mid: string, limit = 50): Promise<Message[]> {
  const since = new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString();
  return (await getStore().list<Message>(MESSAGES, { merchantId: mid, since, limit })).map((d) => d.data);
}

export async function postMessage(mid: string, author: string, text: unknown, to?: string[], by?: string, file?: Message['file']): Promise<{ ok: true; message: Message } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const t = typeof text === 'string' ? text.trim() : '';
  if (!t || t.length > MAX) return { ok: false, error: `Message: 1 to ${MAX} characters.` };
  const message: Message = { id: crypto.randomUUID(), text: t, author: author.slice(0, 60), at: new Date().toISOString(), ...(to?.length ? { to } : {}), ...(by ? { by } : {}), ...(file ? { file } : {}) };
  await getStore().put(MESSAGES, message.id, mid, message, message.at);
  return { ok: true, message };
}

export async function removeMessage(mid: string, id: string): Promise<boolean> {
  const d = await getStore().get<Message>(MESSAGES, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().remove(MESSAGES, id);
  return true;
}

/** Scheduled task: drop messages past their retention. */
export async function sweepMessages(now = Date.now()): Promise<number> {
  const old = await getStore().list<Message>(MESSAGES, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 1000 });
  for (const d of old) await getStore().remove(MESSAGES, d.id);
  return old.length;
}
