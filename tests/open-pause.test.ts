import { describe, expect, it } from 'vitest';
import { getStore } from '../lib/core/store';
import { claimShift, decideShift, publishShift } from '../lib/domain/open-shifts';
import { PLANNED, type Planned } from '../lib/domain/staff';
import { connect, fakeClover, MID } from './helpers';

describe('an open shift with a planned break', () => {
  it('refuses a break outside the hours and keeps a good one when taken', async () => {
    fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana' }] } : undefined)]); await connect();
    const date = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    expect((await publishShift(MID, { date, start: '09:00', end: '17:00', pauseFrom: '18:00', pauseMinutes: '30' })).ok).toBe(false);
    expect((await publishShift(MID, { date, start: '09:00', end: '17:00', pauseFrom: '12:00' })).ok).toBe(false);
    const made = await publishShift(MID, { date, start: '09:00', end: '17:00', pauseFrom: '12:00', pauseMinutes: '30' });
    if (!made.ok) throw new Error(made.error);
    await claimShift(MID, 'EMPLOYEE0001', made.shift.id, true);
    await decideShift(MID, made.shift.id, true);
    expect((await getStore().get<Planned>(PLANNED, made.shift.id))?.data.pause).toEqual({ from: '12:00', minutes: 30 });
  });
});
