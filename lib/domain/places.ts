// Who and which shift belong to a location the owner typed in « Locations ». Optional: a person has at most one home
// location, and a shift may name another one for that day. Nothing is read from Clover and no right depends on it.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { listLocations, type Location } from './locations';
import { employees, PLANNED, type Planned } from './staff';

const key = (mid: string) => `m:${mid}:st4ff:home`;
export interface Places { list: Location[]; home: Record<string, string> }
type Result = { ok: true } | { ok: false; error: string };

/** Assignments to a removed location are ignored, never shown. */
export async function places(mid: string): Promise<Places> {
  const list = await listLocations(mid);
  const known = new Set(list.map((l) => l.id));
  const home = (await getStore().getKv<Record<string, string>>(key(mid))) ?? {};
  return { list, home: Object.fromEntries(Object.entries(home).filter(([, l]) => known.has(l))) };
}

/** The location of a shift: its own, else the person's. '' when none. */
export function placeOf(p: Places, shift: { employeeId: string; locationId?: string }): string {
  return shift.locationId && p.list.some((l) => l.id === shift.locationId) ? shift.locationId : p.home[shift.employeeId] ?? '';
}
export const chosen = (p: Places, id: string) => p.list.find((l) => l.id === id);
export const NO_PLACES: Places = { list: [], home: {} };
/** The name to show next to a shift; '' when no location applies. */
export const placeName = (p: Places, shift: { employeeId: string; locationId?: string }) => chosen(p, placeOf(p, shift))?.name ?? '';

// One assignment at a time, so that two made together both stay.
let writing: Promise<unknown> = Promise.resolve();
const oneAtATime = <T>(work: () => Promise<T>): Promise<T> => { const next = writing.then(work, work); writing = next.catch(() => undefined); return next; };

export async function assignPerson(mid: string, employeeId: unknown, locationId: unknown): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const who = String(employeeId ?? ''); const where = String(locationId ?? '');
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  if (!roster.list.some((e) => e.id === who)) return { ok: false, error: 'Choose an employee.' };
  if (where && !(await listLocations(mid)).some((l) => l.id === where)) return { ok: false, error: 'Choose a location.' };
  return oneAtATime(async () => {
    const home = (await getStore().getKv<Record<string, string>>(key(mid))) ?? {};
    if (where) home[who] = where; else delete home[who];
    await getStore().setKv(key(mid), home);
    return { ok: true };
  });
}

export async function assignShift(mid: string, shiftId: unknown, locationId: unknown): Promise<Result> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const d = await getStore().get<Planned>(PLANNED, String(shiftId ?? ''));
  if (!d || d.merchantId !== mid) return { ok: false, error: 'Choose a shift.' };
  const where = String(locationId ?? '');
  if (where && !(await listLocations(mid)).some((l) => l.id === where)) return { ok: false, error: 'Choose a location.' };
  await getStore().put(PLANNED, d.data.id, mid, { ...d.data, locationId: where || undefined }, new Date(`${d.data.date}T12:00:00Z`).toISOString());
  return { ok: true };
}
