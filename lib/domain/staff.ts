// ST4FF — hours and labour cost from the merchant's Clover employees and shifts (the clock-in truth stays in Clover).
//  - Employees are read from Clover (name, role); the hourly wage is entered here (Clover does not keep it).
//  - Hours per employee for a week (Monday → Sunday, Montréal time), from Clover shifts; a manager's override of the
//    in/out time wins; an open shift counts until now and is flagged (VIP: alert when open > 12 h).
//  - Premium: labour cost vs sales (Clover payments, pre-tax) and planned shifts compared with the real ones.
import { queued } from './queued';
import { listAll } from './all';
import { mapLimit } from './pool';
import { pace } from './pace';
import crypto from 'node:crypto';
import { cloverGetAll, mpath } from '../clover/api';
import { getStore } from '../core/store';
import { localDate, localDayRange } from '../core/time';
import { readOnlyMerchants } from '../app';
import { getRules, splitWeek } from './rules';
import { listLeave, onLeave } from './leave';
import { nextDay, wallTime } from './wall';
import { shiftSales, type ShiftInput, type ShiftSales } from './shift-sales';

export interface Employee { id: string; name: string; role: string | null; wageCents: number | null }
export interface ShiftRow { employeeId: string; name: string; role: string | null; hours: number; shifts: number; open: boolean; longOpen: boolean; costCents: number | null; plannedHours: number; regularHours: number; overtimeHours: number; payCents: number | null }
export interface DayRow { date: string; hours: number; costCents: number | null; salesCents: number | null; missingWages: number }
export interface Alert { kind: 'open' | 'late' | 'break'; employeeId: string; name: string; date: string; minutes: number }
export interface Planned { id: string; employeeId: string; date: string; start: string; end: string; note?: string; pause?: { from: string; minutes: number }; locationId?: string; draft?: boolean }
export const WAGES = 'wages';
export const PLANNED = 'planned';

/** Monday of the week containing `date` (YYYY-MM-DD), shifted by `offset` weeks. */
export function weekOf(date: string, offset = 0): { from: string; to: string } {
  const d = new Date(`${date}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow + offset * 7);
  const from = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 6);
  return { from, to: d.toISOString().slice(0, 10) };
}

export async function employees(mid: string): Promise<{ ok: true; list: Employee[] } | { ok: false; error: string }> {
  const r = await cloverGetAll<any>(mid, mpath(mid, '/employees'), { expand: 'roles' });
  if (!r.ok) return { ok: false, error: r.error ?? 'Could not read Clover employees.' };
  const wages = Object.fromEntries((await listAll<{ employeeId: string; wageCents: number }>(WAGES, { merchantId: mid })).map((d) => [d.data.employeeId, d.data.wageCents]));
  const list = r.items.filter((e) => !e.deletedTime).map((e) => ({ id: String(e.id), name: String(e.name ?? e.nickname ?? e.id), role: e.roles?.elements?.[0]?.name ?? e.role ?? null, wageCents: wages[String(e.id)] ?? null }));
  // Two people with the same name must never look alike in a list: the end of their Clover id is added.
  const count = new Map<string, number>();
  for (const e of list) count.set(e.name.trim().toLowerCase(), (count.get(e.name.trim().toLowerCase()) ?? 0) + 1);
  const same = (e: { name: string }) => e.name.trim().replace(/\s+/g, ' ').toLowerCase();
  const short = new Map<string, number>();
  for (const e of list) short.set(`${same(e)}|${e.id.slice(-4)}`, (short.get(`${same(e)}|${e.id.slice(-4)}`) ?? 0) + 1);
  // The last four characters, or the whole id when two homonyms also end alike.
  return { ok: true, list: list.map((e) => ((count.get(e.name.trim().toLowerCase()) ?? 0) > 1 ? { ...e, name: `${e.name.trim()} (#${(short.get(`${same(e)}|${e.id.slice(-4)}`) ?? 0) > 1 ? e.id : e.id.slice(-4)})` } : e)) };
}

async function requireActiveEmployee(mid: string, employeeId: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  return activeIn(roster.list, employeeId);
}

function activeIn(list: Employee[], employeeId: string): { ok: true; name: string } | { ok: false; error: string } {
  const found = list.find((employee) => employee.id === employeeId);
  return found
    ? { ok: true, name: found.name }
    : { ok: false, error: 'Employee is not active in Clover.' };
}

export async function setWage(mid: string, employeeId: string, wageCents: number): Promise<{ ok: boolean; error?: string; name?: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const id = employeeId.trim().toUpperCase();
  if (!id) return { ok: false, error: 'Choose an employee.' };
  if (!/^[A-Z0-9]{8,20}$/.test(id)) return { ok: false, error: 'Unknown employee.' };
  if (!Number.isInteger(wageCents) || wageCents < 0 || wageCents > 50_000) return { ok: false, error: 'Wage: 0 to 500 $ / hour.' };
  const active = await requireActiveEmployee(mid, id);
  if (!active.ok) return active;
  await getStore().put(WAGES, `${mid}:${id}`, mid, { employeeId: id, wageCents });
  return { ok: true, name: active.name };
}

const shiftStart = (s: any) => Number(s.overrideInTime ?? s.inTime) || 0;
const shiftEnd = (s: any) => Number(s.overrideOutTime ?? s.outTime) || 0;

/** Hours a shift overlaps the window (open shifts count until `now`). */
export function shiftHours(s: any, start: number, end: number, now = Date.now()): number {
  const a = shiftStart(s); const b = shiftEnd(s) || now;
  if (!a || b <= a) return 0;
  return Math.max(0, Math.min(b, end) - Math.max(a, start)) / 3_600_000;
}

/** What several weeks share (the payroll): the people and their shifts are read once, sales are not needed. */
export interface Preread { roster: Extract<Awaited<ReturnType<typeof employees>>, { ok: true }>; shifts: Map<string, any[]> }

export async function readPeriod(mid: string, from: string): Promise<({ ok: true } & Preread) | { ok: false; error: string }> {
  const roster = await employees(mid);
  if (!roster.ok) return roster;
  const start = localDayRange(from)[0];
  const reads = await mapLimit(roster.list, 4, (emp) => shiftsOf(mid, emp.id, start), (r) => !r.ok);
  for (const [i, emp] of roster.list.entries()) { const r = reads[i]; if (!r.ok) return { ok: false, error: `Could not read shifts for ${emp.name}: ${r.error}` }; }
  return { ok: true, roster, shifts: new Map(roster.list.map((emp, i) => [emp.id, (reads[i] as { items: any[] }).items])) };
}

async function shiftsOf(mid: string, employeeId: string, start: number): Promise<{ ok: true; items: any[] } | { ok: false; error: string }> {
  await pace(mid); // under Clover's rate limit, however large the team
  const path = mpath(mid, `/employees/${encodeURIComponent(employeeId)}/shifts`);
  const r = await cloverGetAll<any>(mid, path, { filter: `inTime>=${start - 86400_000}` });
  if (r.ok) return { ok: true, items: r.items };
  const all = await cloverGetAll<any>(mid, path); // the filter is not accepted everywhere: read all, keep the window
  if (all.ok) return { ok: true, items: all.items };
  return { ok: false, error: all.error ?? r.error ?? 'Could not read Clover shifts.' };
}

const MAX_PAYMENTS = 100_000;

export async function weekReport(mid: string, from: string, to: string, now = Date.now(), pre?: Preread): Promise<{ ok: true; roster: Employee[]; rows: ShiftRow[]; alerts: Alert[]; days: DayRow[]; shifts: ShiftSales[]; totalHours: number; costCents: number; salesCents: number | null } | { ok: false; error: string }> {
  const e = pre?.roster ?? await employees(mid);
  if (!e.ok) return e;
  const start = localDayRange(from)[0]; const end = localDayRange(to)[1];
  // Drafts are left out: planned-against-worked and « late » only concern shifts the team was shown.
  const planned = (await listPlanned(mid, from, to)).filter((p) => !p.draft && p.date >= from && p.date <= to);
  const rows: ShiftRow[] = [];
  const alerts: Alert[] = [];
  const rules = await getRules(mid);
  const worked: ShiftInput[] = [];
  // Day by day (Montréal days): hours, cost at the base wage (overtime is a weekly total, not split by day), sales.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${from}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10);
    return { date, range: localDayRange(date), hours: 0, cost: null as number | null, missing: 0 };
  }).filter((d) => d.date <= to);
  // Shifts are read four at a time, sales alongside: five requests at most, Clover's limit per merchant.
  const paying = pre ? Promise.resolve({ ok: false, items: [] as any[] }) : cloverGetAll<any>(mid, mpath(mid, '/payments'), { filter: [`createdTime>=${start}`, `createdTime<${end}`] }, MAX_PAYMENTS);
  const reads = pre ? e.list.map((emp) => ({ ok: true as const, items: pre.shifts.get(emp.id) ?? [] })) : await mapLimit(e.list, 4, (emp) => shiftsOf(mid, emp.id, start), (r) => !r.ok);
  for (const [i, emp] of e.list.entries()) {
    const shiftResult = reads[i];
    if (!shiftResult.ok) return { ok: false, error: `Could not read shifts for ${emp.name}: ${shiftResult.error}` };
    const shifts = shiftResult.items.filter((s) => shiftHours(s, start, end, now) > 0);
    const hours = shifts.reduce((t, s) => t + shiftHours(s, start, end, now), 0);
    // Clipped to the week, so a shift crossing Sunday night is counted once in each week.
    for (const s of shifts) worked.push({ employeeId: emp.id, name: emp.name, start: Math.max(shiftStart(s), start), end: Math.min(shiftEnd(s) || now, end), open: !shiftEnd(s), wageCents: emp.wageCents });
    for (const day of days) {
      const h = shifts.reduce((t, s) => t + shiftHours(s, day.range[0], day.range[1], now), 0);
      day.hours += h;
      if (h && emp.wageCents === null) day.missing++;
      if (h && emp.wageCents !== null) day.cost = (day.cost ?? 0) + h * emp.wageCents;
    }
    const open = shifts.some((s) => !shiftEnd(s));
    const longOpen = shifts.some((s) => !shiftEnd(s) && now - shiftStart(s) > 12 * 3_600_000);
    const plannedHours = planned.filter((p) => p.employeeId === emp.id).reduce((t, p) => t + plannedLength(p), 0);
    // Alerts: shift left open, a block longer than the meal-break limit, first clock-in after the planned start.
    for (const s of shifts) {
      const length = ((shiftEnd(s) || now) - shiftStart(s)) / 60_000;
      const date = localDate(shiftStart(s));
      if (!shiftEnd(s) && length > 12 * 60) alerts.push({ kind: 'open', employeeId: emp.id, name: emp.name, date, minutes: Math.round(length) });
      else if (length > rules.breakAfterHours * 60) alerts.push({ kind: 'break', employeeId: emp.id, name: emp.name, date, minutes: Math.round(length) });
    }
    for (const p of planned.filter((x) => x.employeeId === emp.id)) {
      const due = wallTime(p.date, toMin(p.start));
      const first = shifts.map(shiftStart).filter((t) => localDate(t) === p.date).sort((a, b) => a - b)[0];
      const late = ((first ?? now) - due) / 60_000;
      // No clock-in at all counts as late only while the planned day is still running.
      if (late > rules.lateGraceMinutes && (first !== undefined || localDate(now) === p.date)) alerts.push({ kind: 'late', employeeId: emp.id, name: emp.name, date: p.date, minutes: Math.round(late) });
    }
    if (!hours && !plannedHours) continue;
    rows.push({ employeeId: emp.id, name: emp.name, role: emp.role, hours: Math.round(hours * 100) / 100, shifts: shifts.length, open, longOpen, costCents: emp.wageCents === null ? null : Math.round(hours * emp.wageCents), plannedHours, ...splitWeek(hours, emp.wageCents, rules) });
  }
  const pay = await paying;
  if (pay.ok && pay.items.length >= MAX_PAYMENTS) pay.ok = false;
  const salesCents = pay.ok ? pay.items.filter((p) => !p.result || p.result === 'SUCCESS').reduce((t, p) => t + (Number(p.amount) || 0) - (Number(p.taxAmount) || 0), 0) : null;
  const net = (p: any) => (Number(p.amount) || 0) - (Number(p.taxAmount) || 0);
  const byDay: DayRow[] = days.map((d) => ({
    date: d.date, missingWages: d.missing, hours: Math.round(d.hours * 100) / 100, costCents: d.cost === null ? null : Math.round(d.cost),
    salesCents: pay.ok ? pay.items.filter((p) => (!p.result || p.result === 'SUCCESS') && Number(p.createdTime) >= d.range[0] && Number(p.createdTime) < d.range[1]).reduce((t, p) => t + net(p), 0) : null,
  }));
  const paid = pay.ok ? pay.items.filter((p) => !p.result || p.result === 'SUCCESS').map((p) => ({ at: Number(p.createdTime), netCents: net(p) })) : null;
  return { ok: true, roster: e.list, shifts: shiftSales(worked, paid), days: byDay, rows: rows.sort((a, b) => b.hours - a.hours), alerts, totalHours: Math.round(rows.reduce((t, r) => t + r.hours, 0) * 100) / 100, costCents: rows.reduce((t, r) => t + (r.costCents ?? 0), 0), salesCents };
}

const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
/** Hours really elapsed: a night shift is 7 or 9 h when the clocks change (without a date, the wall-clock length). */
/** Planned shifts around the dates asked (not "the latest N": an old week would come back empty). */
export async function listPlanned(mid: string, from: string, to: string): Promise<Planned[]> {
  return (await listAll<Planned>(PLANNED, { merchantId: mid, since: `${from}T00:00:00.000Z`, until: `${nextDay(to)}T23:59:59.999Z` })).map((d) => d.data);
}

export const plannedLength = (p: Pick<Planned, 'start' | 'end'> & { date?: string }) => {
  const a = toMin(p.start); const b = toMin(p.end); const over = b <= a;
  if (!p.date) return (b - a + (over ? 24 * 60 : 0)) / 60;
  return (wallTime(over ? nextDay(p.date) : p.date, b) - wallTime(p.date, a)) / 3_600_000;
};

async function planShift_(mid: string, p: { employeeId?: unknown; date?: unknown; start?: unknown; end?: unknown }, pre?: Extract<Awaited<ReturnType<typeof employees>>, { ok: true }>): Promise<{ ok: true; planned: Planned; name: string } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const employeeId = String(p.employeeId ?? '').trim().toUpperCase(); const date = String(p.date ?? ''); const start = String(p.start ?? ''); const end = String(p.end ?? '');
  if (!/^[A-Z0-9]{8,20}$/i.test(employeeId)) return { ok: false, error: 'Choose an employee.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'Date is not valid.' };
  const dateValue = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(dateValue.getTime()) || dateValue.toISOString().slice(0, 10) !== date) return { ok: false, error: 'Date is not valid.' };
  if (date < localDate(Date.now() - 31 * 86400_000)) return { ok: false, error: 'The date cannot be more than 31 days in the past.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) return { ok: false, error: 'Times must be HH:MM.' };
  if (start === end) return { ok: false, error: 'The end time must differ from the start time.' };
  if (plannedLength({ start, end }) > 16) return { ok: false, error: 'A shift cannot be longer than 16 hours.' };
  const active = pre ? activeIn(pre.list, employeeId) : await requireActiveEmployee(mid, employeeId);
  if (!active.ok) return active;
  // Entered twice, the same shift would count its hours twice (week copy already skips identical ones).
  if ((await listPlanned(mid, date, date)).some((x) => x.employeeId === employeeId.toUpperCase() && x.date === date && x.start === start && x.end === end)) return { ok: false, error: 'This shift is already planned.' };
  const planned: Planned = { id: crypto.randomUUID(), employeeId, date, start, end };
  // Read here and not through publish.ts, which imports this file.
  if ((await getStore().getKv<boolean>(`m:${mid}:st4ff:manual-publish`)) === true) planned.draft = true;
  await getStore().put(PLANNED, planned.id, mid, planned, new Date(`${date}T12:00:00Z`).toISOString());
  return { ok: true, planned, name: active.name };
}

export async function removeShift(mid: string, id: string): Promise<boolean> {
  if (readOnlyMerchants().has(mid)) return false;
  const d = await getStore().get<Planned>(PLANNED, id);
  if (!d || d.merchantId !== mid) return false;
  await getStore().remove(PLANNED, id);
  return true;
}

/** Copy the planned shifts of the week before \`from\` into the week starting \`from\`; identical shifts are not doubled. */
async function copyWeek_(mid: string, from: string): Promise<{ ok: true; added: number; skipped: number; onLeave: number } | { ok: false; error: string }> {
  const prev = weekOf(from, -1);
  const target = weekOf(from);
  const all = await listPlanned(mid, prev.from, target.to);
  const same = (p: Planned) => `${p.employeeId}|${p.date}|${p.start}|${p.end}`;
  const existing = new Set(all.filter((p) => p.date >= target.from && p.date <= target.to).map(same));
  let added = 0; let skipped = 0; let warned = 0;
  const leave = await listLeave(mid);
  // Read once, before anything is written: if Clover cannot be read nothing is copied and the reason is said. A read
  // per shift could fail halfway and count a shift that was never tried as « skipped ».
  const roster = await employees(mid);
  if (!roster.ok) return { ok: false, error: roster.error };
  for (const p of all.filter((x) => x.date >= prev.from && x.date <= prev.to)) {
    const d = new Date(`${p.date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7);
    const next = { ...p, date: d.toISOString().slice(0, 10) };
    // The break travels with the shift; the note is about that day only.
    if (existing.has(same(next))) { skipped++; continue; }
    const r = await planShift(mid, next, roster); // same checks as a shift typed by hand (active employee, length)
    if (r.ok && (p.pause || p.locationId)) await getStore().put(PLANNED, r.planned.id, mid, { ...r.planned, pause: p.pause, locationId: p.locationId }, new Date(`${r.planned.date}T12:00:00Z`).toISOString());
    if (r.ok) { added++; if (onLeave(leave, r.planned.employeeId, r.planned.date)) warned++; } else skipped++;
  }
  return { ok: true, added, skipped, onLeave: warned };
}

export const planShift = queued('plan', planShift_);
export const copyWeek = queued('copy', copyWeek_);
