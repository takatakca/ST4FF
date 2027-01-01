import { describe, expect, it } from 'vitest';
import { getStore } from '../lib/core/store';
import { askSwap, answerSwap, decideSwap } from '../lib/domain/swaps';
import { PLANNED, type Planned } from '../lib/domain/staff';
import { connect, fakeClover, MID } from './helpers';

const people = [{ id: 'EMPLOYEE0001', name: 'Ana' }, { id: 'EMPLOYEE0002', name: 'Bob' }];

describe('a swapped shift', () => {
  it('stays at the location it was offered at', async () => {
    fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: people } : undefined)]); await connect();
    await getStore().setKv(`m:${MID}:st4ff:locations`, [{ id: 'n', name: 'Nord', min: {} }, { id: 's', name: 'Sud', min: {} }]);
    await getStore().setKv(`m:${MID}:st4ff:home`, { EMPLOYEE0001: 'n', EMPLOYEE0002: 's' });
    const date = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    await getStore().put(PLANNED, 'shift1', MID, { id: 'shift1', employeeId: 'EMPLOYEE0001', date, start: '09:00', end: '17:00' }, `${date}T12:00:00.000Z`);
    const asked = await askSwap(MID, 'EMPLOYEE0001', { shiftId: 'shift1', to: 'EMPLOYEE0002' });
    if (!asked.ok) throw new Error(asked.error);
    await answerSwap(MID, 'EMPLOYEE0002', asked.swap.id, 'accept');
    expect((await decideSwap(MID, asked.swap.id, true)).ok).toBe(true);
    expect((await getStore().get<Planned>(PLANNED, 'shift1'))?.data).toMatchObject({ employeeId: 'EMPLOYEE0002', locationId: 'n' });
  });
});
