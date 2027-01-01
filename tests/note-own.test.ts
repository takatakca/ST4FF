import { describe, expect, it } from 'vitest';
import { getStore } from '../lib/core/store';
import { PLANNED, weekOf } from '../lib/domain/staff';
import { teamWeek } from '../lib/domain/team-week';
import { localDate } from '../lib/core/time';
import { connect, fakeClover, MID } from './helpers';

describe('a shift note on the week', () => {
  it('is given to its own person only', async () => {
    fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana' }, { id: 'EMPLOYEE0002', name: 'Bob' }] } : undefined)]); await connect();
    const date = weekOf(localDate()).from;
    await getStore().put(PLANNED, 's', MID, { id: 's', employeeId: 'EMPLOYEE0001', date, start: '09:00', end: '17:00', note: 'Keys' }, `${date}T12:00:00.000Z`);
    const note = async (me?: string) => { const r = await teamWeek(MID, 0, false, me); return r.ok ? r.days.flatMap((d) => d.shifts)[0]?.note : 'error'; };
    expect([await note('EMPLOYEE0001'), await note('EMPLOYEE0002'), await note()]).toEqual(['Keys', undefined, undefined]);
  });
});
