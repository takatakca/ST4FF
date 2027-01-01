import { describe, expect, it } from 'vitest';
import { connect, fakeClover, MID } from './helpers';
import { correct, listPunches } from '../lib/domain/timeclock';

describe('correcting a finished punch', () => {
  it('keeps the departure when the field is left out, and refuses an arrival after it', async () => {
    fakeClover([(u) => (u.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana' }] } : undefined)]); await connect();
    const now = Date.parse('2027-01-10T20:00:00Z');
    const first = await correct(MID, 'boss', { employeeId: 'EMPLOYEE0001', date: '2027-01-08', in: '08:00', out: '16:00' }, now);
    if (!first.ok) throw new Error(first.error);
    const punch = (await listPunches(MID))[0];
    expect((await correct(MID, 'boss', { punch: punch.id, in: '07:00' }, now)).ok).toBe(true);
    expect((await listPunches(MID))[0].out).toBe(punch.out);
    expect(await correct(MID, 'boss', { punch: punch.id, in: '17:00' }, now)).toMatchObject({ ok: false });
  });
});
