// Premium — week templates: the shifts of a planned week kept under a name, applied to another week in one step.
import { queued } from './queued';
import { positions } from './positions';
import { manualPublish } from './publish';
import { placeOf, places } from './places';
import crypto from 'node:crypto';
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { listAll } from './all';
import { listLeave, onLeave } from './leave';
import { employees, listPlanned, PLANNED, type Planned } from './staff';

export const TEMPLATES = 'templates';
export const MAX_TEMPLATES = 20;
export interface Template { id: string; name: string; shifts: Array<{ employeeId: string; day: number; start: string; end: string }> }
const dayOf = (from: string, k: number) => new Date(Date.parse(`${from}T12:00:00Z`) + k * 86400_000).toISOString().slice(0, 10);

export async function listTemplates(mid: string): Promise<Template[]> {
  return (await listAll<Template>(TEMPLATES, { merchantId: mid })).map((d) => d.data).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** `from` is the Monday of the week being kept. */
async function saveTemplate_(mid: string, name: unknown, from: string, dry = false): Promise<{ ok: true; template: Template } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const label = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!label || label.length > 40) return { ok: false, error: 'Name: 1 to 40 characters.' };
  const week = (await listPlanned(mid, from, dayOf(from, 6))).filter((p) => p.date >= from && p.date <= dayOf(from, 6));
  if (!week.length) return { ok: false, error: 'This week has no planned shift to keep.' };
  const all = await listTemplates(mid);
  if (all.some((t) => t.name.toLowerCase() === label.toLowerCase())) return { ok: false, error: 'A template already has this name.' };
  if (all.length >= MAX_TEMPLATES) return { ok: false, error: 'There are already 20 templates: remove one first.' };
  const template: Template = { id: crypto.randomUUID(), name: label, shifts: week.map((p) => ({ employeeId: p.employeeId, day: Math.round((Date.parse(p.date) - Date.parse(from)) / 86400_000), start: p.start, end: p.end })) };
  if (dry) return { ok: true, template };
  await getStore().put(TEMPLATES, template.id, mid, template);
  return { ok: true, template };
}

/** Identical shifts are not doubled; days older than 31 days and people no longer in Clover are left out and counted. */
async function applyTemplate_(mid: string, id: string, from: string, role = '', location = '', position = ''): Promise<{ ok: true; added: number; skipped: number; gone: number; onLeave: number } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const d = await getStore().get<Template>(TEMPLATES, id);
  if (!d || d.merchantId !== mid) return { ok: false, error: 'Choose a template.' };
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  const active = new Set(roster.list.map((e) => e.id));
  const leave = await listLeave(mid);
  const same = (p: Pick<Planned, 'employeeId' | 'date' | 'start' | 'end'>) => `${p.employeeId}|${p.date}|${p.start}|${p.end}`;
  const existing = new Set((await listPlanned(mid, from, dayOf(from, 6))).map(same));
  const oldest = localDate(Date.now() - 31 * 86400_000);
  let added = 0; let skipped = 0; let gone = 0; let warned = 0;
  // A role keeps only the shifts of the people who hold it today.
  const wanted = role ? new Set(roster.list.filter((e) => e.role === role).map((e) => e.id)) : null;
  // A location keeps the shifts of the people who belong there.
  const where = location ? await places(mid) : null;
  const held = position ? await positions(mid) : null;
  const draft = await manualPublish(mid);
  for (const s of d.data.shifts) {
    if (where && placeOf(where, s) !== location) continue;
    if (wanted && !wanted.has(s.employeeId)) continue;
    if (held && held.of[s.employeeId] !== position) continue;
    const planned: Planned = { id: crypto.randomUUID(), employeeId: s.employeeId, date: dayOf(from, s.day), start: s.start, end: s.end, ...(draft ? { draft } : {}) };
    if (!active.has(s.employeeId)) { gone++; continue; }
    if (planned.date < oldest || existing.has(same(planned))) { skipped++; continue; }
    if (onLeave(leave, planned.employeeId, planned.date)) warned++;
    await getStore().put(PLANNED, planned.id, mid, planned, new Date(`${planned.date}T12:00:00Z`).toISOString());
    existing.add(same(planned)); added++;
  }
  return { ok: true, added, skipped, gone, onLeave: warned };
}

async function removeTemplate_(mid: string, id: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid)) return false;
  const d = await getStore().get<Template>(TEMPLATES, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().remove(TEMPLATES, id);
  return true;
}

export const saveTemplate = queued('templates', saveTemplate_);
export const checkTemplate = (mid: string, name: unknown, from: string) => saveTemplate_(mid, name, from, true);
export const applyTemplate = queued('templates', applyTemplate_);
export const removeTemplate = queued('templates', removeTemplate_);
