import { describe, expect, it } from 'vitest';
import { getStore } from '../lib/core/store';
import { claimShift, decideShift, publishShift } from '../lib/domain/open-shifts';
import { PLANNED, type Planned } from '../lib/domain/staff';
import { connect, fakeClover, MID } from './helpers';

describe('an open shift with a location', () => {
  it('keeps it when taken, and refuses an unknown one', async () => {
    fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana' }] } : undefined)]); await connect();
    await getStore().setKv(`m:${MID}:st4ff:locations`, [{ id: 'n', name: 'Nord', min: {} }]);
    const date = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    expect((await publishShift(MID, { date, start: '09:00', end: '17:00', locationId: 'zz' })).ok).toBe(false);
    const made = await publishShift(MID, { date, start: '09:00', end: '17:00', locationId: 'n' });
    if (!made.ok) throw new Error(made.error);
    await claimShift(MID, 'EMPLOYEE0001', made.shift.id, true);
    expect((await decideShift(MID, made.shift.id, true)).ok).toBe(true);
    expect((await getStore().get<Planned>(PLANNED, made.shift.id))?.data).toMatchObject({ locationId: 'n' });
  });
});
