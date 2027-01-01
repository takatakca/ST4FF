// VIP — locations typed by the manager (name only) and, per location, the lowest role wished for each ST4FF action.
// CONFIGURATION ONLY: nothing reads it to allow or refuse anything. How people and shifts belong to a location is not
// decided, so the screen says so. The rules in force stay Account → Authorized actions.
import { queued } from './queued';
import crypto from 'node:crypto';
import { actions } from './index';
import { readOnlyMerchants } from '../app';
import { isRole, type Role } from '../core/roles';
import { getStore } from '../core/store';

export interface Location { id: string; name: string; min: Record<string, Role> }
export const MAX_LOCATIONS = 20;
const key = (mid: string) => `m:${mid}:st4ff:locations`;

export const listLocations = async (mid: string): Promise<Location[]> => (await getStore().getKv<Location[]>(key(mid))) ?? [];

async function addLocation_(mid: string, name: unknown, dry = false): Promise<{ ok: true; location: Location } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const n = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!n || n.length > 40) return { ok: false, error: 'Name: 1 to 40 characters.' };
  const list = await listLocations(mid);
  if (list.length >= MAX_LOCATIONS) return { ok: false, error: 'Too many locations (20).' };
  if (list.some((l) => l.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: 'This location already exists.' };
  const location: Location = { id: crypto.randomUUID(), name: n, min: {} };
  if (dry) return { ok: true, location };
  await getStore().setKv(key(mid), [...list, location]);
  return { ok: true, location };
}

async function removeLocation_(mid: string, id: string): Promise<boolean> {
  const list = await listLocations(mid);
  const next = list.filter((l) => l.id !== id);
  if (next.length === list.length) return false;
  await getStore().setKv(key(mid), next);
  return true;
}

/** `input`: { <action key>: role }. Unknown actions and roles are ignored; an empty value goes back to the general rule. */
async function setLocationRoles_(mid: string, id: string, input: Record<string, unknown>): Promise<Location | null> {
  if (readOnlyMerchants().has(mid)) return null;
  const list = await listLocations(mid);
  const found = list.find((l) => l.id === id);
  if (!found) return null;
  for (const a of actions) {
    const v = input[a.key];
    if (isRole(v)) found.min[a.key] = v; else if (v === 'general') delete found.min[a.key];
  }
  await getStore().setKv(key(mid), list);
  return found;
}

export const addLocation = queued('locations', addLocation_);
export const checkLocation = (mid: string, name: unknown) => addLocation_(mid, name, true);
export const removeLocation = queued('locations', removeLocation_);
export const setLocationRoles = queued('locations', setLocationRoles_);
