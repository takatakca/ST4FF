// A time written on the schedule ("09:00" on a date) → the instant it happens in the merchant's time zone.
// Midnight plus nine hours is not 09:00 on the two days a year the clocks change.
import { appTimeZone, localDayRange } from '../core/time';

/** `minutes` after 00:00 on the wall clock of `date` (under 24 h). */
export function wallTime(date: string, minutes: number, tz = appTimeZone()): number {
  const at = localDayRange(date, tz)[0] + minutes * 60_000;
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).format(at).split(':').map(Number);
  let off = minutes - (h * 60 + m);
  if (off > 720) off -= 1440; if (off < -720) off += 1440;
  return at + off * 60_000;
}

export const nextDay = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
