import { describe, expect, it } from 'vitest';
import { connect, fakeClover, MID } from './helpers';
import { correct, listPunches } from '../lib/domain/timeclock';

const setup = async () => { fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana' }] } : undefined)]); await connect(); };

describe('breaks when a punch is corrected', () => {
  it('are not lost unless asked', async () => {
    await setup();
    const now = Date.parse('2027-01-10T20:00:00Z');
    await correct(MID, 'boss', { employeeId: 'EMPLOYEE0001', date: '2027-01-08', in: '08:00', out: '16:00', breakFrom: '12:00', breakTo: '12:30' }, now);
    const id = (await listPunches(MID))[0].id;
    expect(await correct(MID, 'boss', { punch: id, in: '13:00' }, now)).toMatchObject({ ok: false });
    expect((await listPunches(MID))[0].breaks).toHaveLength(1);
    expect((await correct(MID, 'boss', { punch: id, in: '13:00', dropBreak: '1' }, now)).ok).toBe(true);
    expect((await listPunches(MID))[0].breaks).toHaveLength(0);
  });
});
