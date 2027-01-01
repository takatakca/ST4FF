// Manual publication, off by default: every shift is seen as soon as it is saved. When the business turns it on, new
// and moved shifts stay drafts, seen by managers only, until the week is published.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { listPlanned, PLANNED, weekOf, type Planned } from './staff';

const key = (mid: string) => `m:${mid}:st4ff:manual-publish`;
export const manualPublish = async (mid: string) => (await getStore().getKv<boolean>(key(mid))) === true;
export const published = (list: Planned[]) => list.filter((s) => !s.draft);
const save = (mid: string, p: Planned) => getStore().put(PLANNED, p.id, mid, p, new Date(`${p.date}T12:00:00Z`).toISOString());

/** Turning it off publishes every draft still coming: nothing stays hidden with no button to show it. */
export async function setManualPublish(mid: string, on: boolean): Promise<boolean> {
  if (readOnlyMerchants().has(mid)) return false;
  await getStore().setKv(key(mid), on);
  if (!on) {
    const today = new Date().toISOString().slice(0, 10);
    for (const s of await listPlanned(mid, weekOf(today, -1).from, weekOf(today, 53).to)) if (s.draft) await save(mid, { ...s, draft: undefined });
  }
  return true;
}

export async function publishWeek(mid: string, from: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const w = weekOf(from);
  const drafts = (await listPlanned(mid, w.from, w.to)).filter((s) => s.draft && s.date >= w.from && s.date <= w.to);
  for (const s of drafts) await save(mid, { ...s, draft: undefined });
  return { ok: true, count: drafts.length };
}
