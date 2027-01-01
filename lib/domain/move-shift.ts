// Move a planned shift to another day and/or person (drag on the board, or the « Move » button). Same checks as a new
// shift: active person, no overlap with their other shifts. The note and the planned break travel with it.
import { readOnlyMerchants } from '../app';
import { getStore } from '../core/store';
import { manualPublish } from './publish';
import { employees, listPlanned, PLANNED, plannedLength, type Planned } from './staff';
import { nextDay } from './wall';

const span = (p: { date: string; start: string; end: string }) => {
  const from = Date.parse(`${p.date}T00:00:00Z`) + (Number(p.start.slice(0, 2)) * 60 + Number(p.start.slice(3))) * 60_000;
  return [from, from + plannedLength({ start: p.start, end: p.end }) * 3_600_000];
};
const before = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) - 86400_000).toISOString().slice(0, 10);

export async function moveShift(mid: string, input: { shiftId?: unknown; date?: unknown; employeeId?: unknown }, dry = false): Promise<{ ok: true; name: string; date: string } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const d = await getStore().get<Planned>(PLANNED, String(input.shiftId ?? ''));
  if (!d || d.merchantId !== mid) return { ok: false, error: 'Choose a shift.' };
  const date = String(input.date ?? d.data.date); const employeeId = String(input.employeeId ?? d.data.employeeId);
  const day = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date || Math.abs(day.getTime() - Date.parse(`${d.data.date}T12:00:00Z`)) > 60 * 86400_000) return { ok: false, error: 'Date is not valid.' };
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  const person = roster.list.find((e) => e.id === employeeId);
  if (!person) return { ok: false, error: 'Employee is not active in Clover.' };
  // With manual publication, a moved shift is a change the team has not been shown yet.
  const moved: Planned = { ...d.data, date, employeeId, ...((await manualPublish(mid)) ? { draft: true } : {}) };
  const [a, b] = span(moved);
  if ((await listPlanned(mid, before(date), nextDay(date))).some((p) => { const [x, y] = span(p); return p.id !== moved.id && p.employeeId === employeeId && x < b && a < y; })) return { ok: false, error: 'The colleague already has a shift at that time.' };
  // A check only: every refusal above is the one the move would get.
  if (!dry) await getStore().put(PLANNED, moved.id, mid, moved, day.toISOString());
  return { ok: true, name: person.name, date };
}
