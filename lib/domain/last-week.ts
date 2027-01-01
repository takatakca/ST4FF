// The last hours read for a week, shown with their time while Clover is read again. Kept in memory only (nothing new
// is stored), for a short while, and hours only: no wages, costs or sales.
export interface Known { at: number; rows: Array<{ name: string; hours: number }>; totalHours: number }

const KEEP_MS = 15 * 60_000;
const MAX = 500;
const store = new Map<string, Known>();

export function rememberWeek(merchantId: string, from: string, rows: Array<{ name: string; hours: number }>, totalHours: number, now = Date.now()): void {
  const key = `${merchantId}:${from}`;
  store.delete(key);
  store.set(key, { at: now, rows: rows.map((r) => ({ name: r.name, hours: r.hours })), totalHours });
  if (store.size > MAX) store.delete(store.keys().next().value!);
}

export function lastWeek(merchantId: string, from: string, now = Date.now()): Known | null {
  const k = store.get(`${merchantId}:${from}`);
  return k && now - k.at <= KEEP_MS ? k : null;
}

/** The same for a payroll period (hours per person), kept apart from the weeks. */
export const rememberPay = (merchantId: string, period: string, rows: Known['rows'], totalHours: number) => rememberWeek(merchantId, `pay:${period}`, rows, totalHours);
export const lastPay = (merchantId: string, period: string) => lastWeek(merchantId, `pay:${period}`);
