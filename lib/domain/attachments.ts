// One small file on a team message: PNG, JPEG or PDF. Checked by its first bytes, not by what the browser says.
// Kept and removed with the message.
import { getStore } from '../core/store';
import { KEEP_DAYS } from './messages';

export const FILES = 'message_files';
export const MAX_BYTES = 300 * 1024;
export interface Attachment { name: string; type: 'image/png' | 'image/jpeg' | 'application/pdf'; size: number }
const MAGIC: Record<Attachment['type'], number[]> = { 'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'image/jpeg': [0xff, 0xd8, 0xff], 'application/pdf': [0x25, 0x50, 0x44, 0x46, 0x2d] };

export function readAttachment(input: unknown): { ok: true; file: Attachment; data: string } | { ok: false; error: string } | null {
  if (input === undefined || input === null) return null;
  const bad = { ok: false as const, error: 'Attachment: PNG, JPEG or PDF, 300 KB at most.' };
  const f = input as { name?: unknown; data?: unknown };
  const m = /^data:(image\/png|image\/jpeg|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(f.data ?? '').slice(0, MAX_BYTES * 2));
  if (!m) return bad;
  const type = m[1] as Attachment['type']; const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_BYTES || !MAGIC[type].every((b, i) => bytes[i] === b)) return bad;
  const ext = type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg';
  // A name that is safe in a header and on any disk, ending as its content says.
  const base = String(f.name ?? '').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 60) || 'fichier';
  return { ok: true, file: { name: `${base}.${ext}`, type, size: bytes.length }, data: m[2] };
}

export const saveFile = (mid: string, messageId: string, data: string) => getStore().put(FILES, `${mid}:${messageId}`, mid, { data });
export const fileData = async (mid: string, messageId: string) => {
  const d = await getStore().get<{ data: string }>(FILES, `${mid}:${messageId}`);
  return d && d.merchantId === mid ? Buffer.from(d.data.data, 'base64') : null;
};
export const removeFile = (mid: string, messageId: string) => getStore().remove(FILES, `${mid}:${messageId}`);

export async function sweepFiles(now = Date.now()): Promise<number> {
  const old = await getStore().list(FILES, { until: new Date(now - KEEP_DAYS * 86400_000).toISOString(), limit: 500 });
  for (const d of old) await getStore().remove(FILES, d.id);
  return old.length;
}
