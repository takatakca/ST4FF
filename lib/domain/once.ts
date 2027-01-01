// A form tried again after a lost answer must not create a second record. The screen sends a key that stays the same
// until it hears of a success; the same key with the same content within ten minutes gets the first answer again.
// Kept in this server's memory only: nothing is stored, and several processes would need the shared store (kit).
import crypto from 'node:crypto';

const TTL = 10 * 60_000;
const done = new Map<string, { at: number; result: Promise<unknown> }>();

export function once<R extends { ok: boolean }>(mid: string, body: Record<string, unknown>, work: () => Promise<R>, now = Date.now()): Promise<R> {
  const { once: token, ...content } = body;
  if (typeof token !== 'string' || !token || token.length > 80) return work();
  for (const [k, v] of done) if (now - v.at > TTL) done.delete(k);
  const key = `${mid}:${token}:${crypto.createHash('sha256').update(JSON.stringify(content)).digest('base64')}`;
  const known = done.get(key);
  if (known) return known.result as Promise<R>;
  const result = work();
  done.set(key, { at: now, result });
  // A refusal or a failure is not remembered: the next try is a real one.
  result.then((r) => { if (!r.ok) done.delete(key); }, () => done.delete(key));
  return result;
}
