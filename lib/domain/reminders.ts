// Reminders of coming shifts: shown on screen, and queued for the VIP outbox, which has no channel connected.
import { getMerchant, listMerchants, merchantTier } from '../clover/oauth';
import { getStore } from '../core/store';
import { localDate } from '../core/time';
import { queue } from './outbox';
import { listPlanned, type Planned } from './staff';
import { published } from './publish';
import { nextDay, wallTime } from './wall';

export const DEFAULT_HOURS = 24;
const key = (mid: string) => `m:${mid}:st4ff:reminder-hours`;
const startOf = (s: Planned) => wallTime(s.date, Number(s.start.slice(0, 2)) * 60 + Number(s.start.slice(3)));

export const reminderHours = async (mid: string) => (await getStore().getKv<number>(key(mid))) ?? DEFAULT_HOURS;

export async function saveReminderHours(mid: string, value: unknown): Promise<{ ok: true; hours: number } | { ok: false; error: string }> {
  const hours = Number(String(value ?? '').trim());
  if (!/^\d{1,2}$/.test(String(value ?? '').trim()) || hours > 72) return { ok: false, error: 'Reminder: 0 to 72 hours.' };
  await getStore().setKv(key(mid), hours);
  return { ok: true, hours };
}

/** Shifts starting within the delay, soonest first. 0 hours = reminders off. */
export function soon(shifts: Planned[], hours: number, now = Date.now()): Array<{ shift: Planned; minutes: number }> {
  return shifts.map((shift) => ({ shift, minutes: Math.round((startOf(shift) - now) / 60_000) })).filter((x) => x.minutes > 0 && x.minutes <= hours * 60).sort((a, b) => a.minutes - b.minutes);
}

/** Scheduled task: each coming shift of a VIP merchant enters the outbox once. Nothing is sent. */
export async function queueReminders(now = Date.now()): Promise<{ queued: number }> {
  let queued = 0;
  for (const { merchantId } of await listMerchants()) {
    if (merchantTier(await getMerchant(merchantId)) !== 'vip') continue;
    const hours = await reminderHours(merchantId);
    if (!hours) continue;
    const from = localDate(now);
    for (const { shift } of soon(published(await listPlanned(merchantId, from, nextDay(nextDay(nextDay(from))))), hours, now)) {
      await queue(merchantId, `reminder:${shift.id}:${shift.employeeId}:${shift.date}:${shift.start}`, { kind: 'reminder', employeeId: shift.employeeId, date: shift.date });
      queued++;
    }
  }
  return { queued };
}
