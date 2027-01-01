// Who a message is for, and who said they read it. A read is recorded only when the person presses « I have read it ».
import { getStore } from '../core/store';
import { listAll } from './all';
import { MESSAGES, type Message } from './messages';

export const READS = 'message_reads';
export interface Read { messageId: string; employeeId: string; at: string }

/** A message with no recipient is for the whole team. */
export const forPerson = (m: Message, me: string) => !m.to?.length || m.to.includes(me);

export async function markRead(mid: string, me: string, messageId: string): Promise<boolean> {
  const d = await getStore().get<Message>(MESSAGES, messageId);
  if (!d || d.merchantId !== mid || d.data.by === me || !forPerson(d.data, me)) return false;
  const id = `${mid}:${messageId}:${me}`;
  if (!(await getStore().get(READS, id))) await getStore().put<Read>(READS, id, mid, { messageId, employeeId: me, at: new Date().toISOString() });
  return true;
}

export async function listReads(mid: string): Promise<Map<string, Read[]>> {
  const out = new Map<string, Read[]>();
  for (const { data } of await listAll<Read>(READS, { merchantId: mid })) out.set(data.messageId, [...(out.get(data.messageId) ?? []), data]);
  return out;
}

export async function removeReads(mid: string, messageId: string): Promise<void> {
  for (const d of await listAll<Read>(READS, { merchantId: mid })) if (d.data.messageId === messageId) await getStore().remove(READS, d.id);
}

export async function sweepReads(now = Date.now(), days = 90): Promise<number> {
  const old = await getStore().list<Read>(READS, { until: new Date(now - days * 86400_000).toISOString(), limit: 2000 });
  for (const d of old) await getStore().remove(READS, d.id);
  return old.length;
}
