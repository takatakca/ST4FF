// The business's own job positions (kitchen, service, cash…), typed by a manager; one per person. Separate from the
// Clover role, which decides rights: a position decides nothing.
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { employees } from './staff';

export interface Position { id: string; name: string }
export interface Positions { list: Position[]; of: Record<string, string> }
export const MAX_POSITIONS = 20;
const key = (mid: string) => `m:${mid}:st4ff:positions`;
type Result = { ok: true } | { ok: false; error: string };

export async function positions(mid: string): Promise<Positions> {
  const p = (await getStore().getKv<Positions>(key(mid))) ?? { list: [], of: {} };
  const known = new Set(p.list.map((x) => x.id));
  return { list: p.list, of: Object.fromEntries(Object.entries(p.of).filter(([, v]) => known.has(v))) };
}

let writing: Promise<unknown> = Promise.resolve();
const change = (mid: string, work: (p: Positions) => string | null): Promise<Result> => {
  const run = async (): Promise<Result> => {
    if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
    const p = await positions(mid);
    const error = work(p);
    if (error) return { ok: false, error };
    await getStore().setKv(key(mid), p);
    return { ok: true };
  };
  const next = writing.then(run, run); writing = next.catch(() => undefined); return next;
};

/** Why this name cannot be added, or null. The same answer before and after sending. */
function refusal(p: Positions, n: string): string | null {
  if (!n || n.length > 30) return 'Position: 1 to 30 characters.';
  if (p.list.length >= MAX_POSITIONS) return 'There are already 20 positions: remove one first.';
  if (p.list.some((x) => x.name.toLowerCase() === n.toLowerCase())) return 'This position already exists.';
  return null;
}
const tidy = (name: unknown) => String(name ?? '').trim().replace(/\s+/g, ' ');

export const positionRefusal = async (mid: string, name: unknown) => refusal(await positions(mid), tidy(name));

export const addPosition = (mid: string, name: unknown) => change(mid, (p) => {
  const n = tidy(name);
  const no = refusal(p, n);
  if (no) return no;
  p.list.push({ id: crypto.randomUUID(), name: n });
  return null;
});
export const removePosition = (mid: string, id: string) => change(mid, (p) => {
  if (!p.list.some((x) => x.id === id)) return 'Not found';
  p.list = p.list.filter((x) => x.id !== id);
  return null;
});
export async function assignPosition(mid: string, employeeId: unknown, positionId: unknown): Promise<Result> {
  const who = String(employeeId ?? ''); const what = String(positionId ?? '');
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  if (!roster.list.some((e) => e.id === who)) return { ok: false, error: 'Choose an employee.' };
  return change(mid, (p) => {
    if (what && !p.list.some((x) => x.id === what)) return 'Choose a position.';
    if (what) p.of[who] = what; else delete p.of[who];
    return null;
  });
}
