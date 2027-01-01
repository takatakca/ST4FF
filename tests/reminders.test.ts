import { describe, expect, it } from 'vitest';
import { getStore } from '../lib/core/store';
import { markRead, listReads, forPerson, removeReads } from '../lib/domain/message-reads';
import { postMessage } from '../lib/domain/messages';
import { pauseGap, setPause } from '../lib/domain/planned-pause';
import { saveReminderHours, soon } from '../lib/domain/reminders';
import { PLANNED, type Planned } from '../lib/domain/staff';

const MID = 'REM1';
const shift: Planned = { id: 's1', employeeId: 'ANA', date: '2026-12-15', start: '09:00', end: '17:00' };
const nine = Date.parse('2026-12-15T14:00:00Z'); // 09:00 in Toronto
const min = (n: number) => n * 60_000;

describe('planned breaks, reminders and read receipts', () => {
  it('keeps a break inside its shift and compares it with the punch', async () => {
    await getStore().put(PLANNED, 's1', MID, shift);
    for (const [from, m] of [['08:00', '30'], ['16:45', '30'], ['12:00', '3'], ['12:00', 'x'], ['', '30']]) expect((await setPause(MID, 's1', from, m)).ok).toBe(false);
    expect(await setPause('OTHER', 's1', '12:00', '30')).toMatchObject({ ok: false });
    expect(await setPause(MID, 's1', '12:00', '30')).toEqual({ ok: true });
    const planned = (await getStore().get<Planned>(PLANNED, 's1'))!.data;
    const punch = { id: 'p', employeeId: 'ANA', date: shift.date, in: nine, out: null, breaks: [] as Array<{ from: number; to: number | null }>, history: [] };
    expect(pauseGap(planned, punch, nine + min(200))).toMatchObject({ missed: false });
    expect(pauseGap(planned, punch, nine + min(240))).toMatchObject({ missed: true, taken: 0 });
    expect(pauseGap(planned, { ...punch, breaks: [{ from: nine + min(190), to: nine + min(210) }] }, nine + min(400))).toMatchObject({ missed: false, taken: 20, late: 10 });
  });

  it('reminds only within the delay, and 0 turns it off', async () => {
    expect(soon([shift], 24, nine - min(60))).toMatchObject([{ minutes: 60 }]);
    expect(soon([shift], 24, nine - min(25 * 60))).toEqual([]);
    expect(soon([shift], 24, nine + min(1))).toEqual([]);
    expect(soon([shift], 0, nine - min(1))).toEqual([]);
    expect(await saveReminderHours(MID, '73')).toMatchObject({ ok: false });
    expect(await saveReminderHours(MID, '12')).toMatchObject({ ok: true, hours: 12 });
  });

  it('records a read only for someone the message is for, once', async () => {
    const r = await postMessage(MID, 'Boss', 'Venez tôt', ['ANA']);
    if (!r.ok) throw new Error(r.error);
    expect(forPerson(r.message, 'BEN')).toBe(false);
    expect(await markRead(MID, 'BEN', r.message.id)).toBe(false);
    expect(await markRead('OTHER', 'ANA', r.message.id)).toBe(false);
    await markRead(MID, 'ANA', r.message.id); await markRead(MID, 'ANA', r.message.id);
    expect((await listReads(MID)).get(r.message.id)?.length).toBe(1);
    await removeReads(MID, r.message.id);
    expect((await listReads(MID)).size).toBe(0);
  });
});
