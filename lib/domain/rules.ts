// VIP — overtime, meal breaks and alerts. Defaults follow Québec's general labour standards (normal week of 40 hours,
// overtime at time and a half, 30-minute meal after 5 consecutive hours). Exceptions exist (some jobs, averaging
// agreements): the merchant can change the numbers, and payroll must be checked before paying.
import { getStore } from '../core/store';
import { readOnlyMerchants } from '../app';

export interface Rules { weekHours: number; multiplier: number; breakAfterHours: number; lateGraceMinutes: number; notify: number }
export const DEFAULT_RULES: Rules = { weekHours: 40, multiplier: 1.5, breakAfterHours: 5, lateGraceMinutes: 10, notify: 0 };
const key = (mid: string) => `m:${mid}:st4ff:rules`;

export async function getRules(mid: string): Promise<Rules> {
  return { ...DEFAULT_RULES, ...((await getStore().getKv<Partial<Rules>>(key(mid))) ?? {}) };
}

const LIMITS: Record<keyof Rules, [number, number]> = { weekHours: [1, 80], multiplier: [1, 3], breakAfterHours: [1, 12], lateGraceMinutes: [0, 120], notify: [0, 1] };

export async function saveRules(mid: string, input: Record<string, unknown>): Promise<{ ok: true; rules: Rules } | { ok: false; error: string }> {
  if (readOnlyMerchants().has(mid)) return { ok: false, error: 'This merchant is read-only.' };
  const next = await getRules(mid);
  for (const k of Object.keys(LIMITS) as Array<keyof Rules>) {
    if (input[k] === undefined || input[k] === '') continue;
    // null is what the form sends for a word: Number(null) would silently become 0.
    // Same for a blank text, false or a list: only a number or a written number is read.
    const raw = input[k];
    const v = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN; const [min, max] = LIMITS[k];
    if (!Number.isFinite(v) || v < min || v > max || (k === 'notify' && !Number.isInteger(v))) return { ok: false, error: `${k}: ${min} to ${max}.` };
    next[k] = v;
  }
  await getStore().setKv(key(mid), next);
  return { ok: true, rules: next };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Regular and overtime hours of one week, and what they cost (null when no wage is entered). */
export function splitWeek(hours: number, wageCents: number | null, r: Rules) {
  const regularHours = round2(Math.min(hours, r.weekHours));
  const overtimeHours = round2(Math.max(0, hours - r.weekHours));
  const payCents = wageCents === null ? null : Math.round((regularHours + overtimeHours * r.multiplier) * wageCents);
  return { regularHours, overtimeHours, payCents };
}

/** A CSV cell that a spreadsheet cannot run as a formula. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
