// The last hours read for a week, shown with their time while Clover is read again. Kept in memory only (nothing new
// is stored), for a short while, and hours only: no wages, costs or sales.
export interface Known { at: number; rows: Array<{ name: string; hours: number }>; totalHours: number }

const KEEP_MS = 15 * 60_000;
const MAX = 500;
const store = new Map<string, Known>();

export function rememberWeek(merchantId: string, from: string, rows: Array<{ name: string; hours: number }>, totalHours: number, now = Date.now()): void {
  const key = `${merchantId}:${from}`;
  // `now` is when the reading started: a slow one finishing late must not replace a newer one.
  if ((store.get(key)?.at ?? 0) > now) return;
  store.delete(key);
  store.set(key, { at: now, rows: rows.map((r) => ({ name: r.name, hours: r.hours })), totalHours });
  if (store.size > MAX) store.delete(store.keys().next().value!);
}

export function lastWeek(merchantId: string, from: string, now = Date.now()): Known | null {
  const k = store.get(`${merchantId}:${from}`);
  return k && now - k.at <= KEEP_MS ? k : null;
}

/** The same for a payroll period (hours per person), kept apart from the weeks. */
export const rememberPay = (merchantId: string, period: string, rows: Known['rows'], totalHours: number, now = Date.now()) => rememberWeek(merchantId, `pay:${period}`, rows, totalHours, now);
export const lastPay = (merchantId: string, period: string) => lastWeek(merchantId, `pay:${period}`);

/** The last alerts read for a week, kept the same way (memory only, a quarter of an hour). */
export interface KnownAlert { label: string; name: string; date: string; minutes: number }
const alerts = new Map<string, { at: number; list: KnownAlert[] }>();
export function rememberAlerts(merchantId: string, from: string, list: KnownAlert[], now = Date.now()): void {
  if ((alerts.get(`${merchantId}:${from}`)?.at ?? 0) > now) return;
  alerts.delete(`${merchantId}:${from}`);
  alerts.set(`${merchantId}:${from}`, { at: now, list });
  if (alerts.size > MAX) alerts.delete(alerts.keys().next().value!);
}
export function lastAlerts(merchantId: string, from: string, now = Date.now()) {
  const k = alerts.get(`${merchantId}:${from}`);
  return k && now - k.at <= KEEP_MS ? k : null;
}
