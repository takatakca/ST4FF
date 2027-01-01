import { describe, expect, it, vi } from 'vitest';
import * as oauth from '../lib/clover/oauth';
import { getStore } from '../lib/core/store';
import { listOutbox } from '../lib/domain/outbox';
import { queueReminders, saveReminderHours } from '../lib/domain/reminders';
import { PLANNED } from '../lib/domain/staff';

const nine = Date.now() + 2 * 3_600_000;
const local = (ms: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', ...o }).format(ms);

describe('scheduled reminders', () => {
  it('queues each coming shift once for a VIP merchant, and nothing when turned off', async () => {
    vi.spyOn(oauth, 'listMerchants').mockResolvedValue([{ merchantId: 'QUEUE1' }] as never);
    vi.spyOn(oauth, 'getMerchant').mockResolvedValue(null);
    vi.spyOn(oauth, 'merchantTier').mockReturnValue('vip');
    const date = local(nine, { year: 'numeric', month: '2-digit', day: '2-digit' });
    const start = local(nine, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    await getStore().put(PLANNED, 'q1', 'QUEUE1', { id: 'q1', employeeId: 'ANA', date, start, end: start }, `${date}T12:00:00.000Z`);
    await queueReminders(); await queueReminders();
    const items = await listOutbox('QUEUE1');
    expect(items).toMatchObject([{ kind: 'reminder', employeeId: 'ANA', date, state: 'pending' }]);
    await saveReminderHours('QUEUE1', '0');
    expect(await queueReminders()).toEqual({ queued: 0 });
  });
});
