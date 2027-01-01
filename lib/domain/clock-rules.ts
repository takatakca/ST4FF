// Rules of ST4FF's own time clock, both off by default: what happens to an arrival well before the planned shift, and
// when a forgotten punch is closed. They concern ST4FF punches only; hours, cost and payroll still come from Clover.
import { getStore } from '../core/store';

export type Early = 'off' | 'warn' | 'block';
export interface ClockRules { early: Early; tolerance: number; maxHours: number; afterEnd: number; closeAt: string; closeMargin: number }
export const DEFAULT_RULES: ClockRules = { early: 'off', tolerance: 10, maxHours: 0, afterEnd: 0, closeAt: '', closeMargin: 30 };
const key = (mid: string) => `m:${mid}:st4ff:clock-rules`;

export const clockRules = async (mid: string): Promise<ClockRules> => ({ ...DEFAULT_RULES, ...((await getStore().getKv<Partial<ClockRules>>(key(mid))) ?? {}) });

export async function saveClockRules(mid: string, input: Record<string, unknown>): Promise<{ ok: true; rules: ClockRules } | { ok: false; error: string }> {
  const old = await clockRules(mid);
  // The screen's form leaves an emptied field out of what it sends: from that form, missing means cleared, that is
  // « never » for the limits and « no closing time ». Other callers keep what they do not send.
  const cleared = input.whole ? { maxHours: 0, afterEnd: 0, closeAt: '' } : {};
  input = { ...cleared, ...input };
  const num = (v: unknown, was: number, max: number) => { const s = String(v ?? '').trim(); return s === '' ? was : /^\d{1,3}$/.test(s) && Number(s) <= max ? Number(s) : null; };
  const early = input.early === undefined ? old.early : String(input.early);
  if (early !== 'off' && early !== 'warn' && early !== 'block') return { ok: false, error: 'Choose what to do with early arrivals.' };
  const tolerance = num(input.tolerance, old.tolerance, 120); const maxHours = num(input.maxHours, old.maxHours, 24); const afterEnd = num(input.afterEnd, old.afterEnd, 240);
  if (tolerance === null) return { ok: false, error: 'Tolerance: 0 to 120 minutes.' };
  if (maxHours === null) return { ok: false, error: 'Longest punch: 0 to 24 hours.' };
  if (afterEnd === null) return { ok: false, error: 'Margin after the shift: 0 to 240 minutes.' };
  const closeAt = input.closeAt === undefined ? old.closeAt : String(input.closeAt).trim();
  if (closeAt && !/^([01]\d|2[0-3]):[0-5]\d$/.test(closeAt)) return { ok: false, error: 'Times must be HH:MM.' };
  const closeMargin = num(input.closeMargin, old.closeMargin, 240);
  if (closeMargin === null) return { ok: false, error: 'Margin after the shift: 0 to 240 minutes.' };
  const rules: ClockRules = { early, tolerance, maxHours, afterEnd, closeAt, closeMargin };
  await getStore().setKv(key(mid), rules);
  return { ok: true, rules };
}
