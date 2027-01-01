// A short instruction on a planned shift, written by a manager and read by the person on the time clock screen.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { PLANNED, type Planned } from './staff';

export const MAX_NOTE = 140;

export async function setNote(mid: string, shiftId: unknown, note: unknown): Promise<{ ok: true; note: string } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const d = await getStore().get<Planned>(PLANNED, String(shiftId ?? ''));
  if (!d || d.merchantId !== mid) return { ok: false, error: 'Choose a shift.' };
  const text = String(note ?? '').trim().replace(/\s+/g, ' ');
  if (text.length > MAX_NOTE) return { ok: false, error: 'Note: 140 characters at most.' };
  await getStore().put(PLANNED, d.data.id, mid, { ...d.data, note: text || undefined }, new Date(`${d.data.date}T12:00:00Z`).toISOString());
  return { ok: true, note: text };
}
