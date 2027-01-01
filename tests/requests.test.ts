import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localDate } from '../lib/core/time';
import { outside, saveAvailability, listAvailability } from '../lib/domain/availability';
import { listLeave } from '../lib/domain/leave';
import { claimShift, decideShift, publishShift } from '../lib/domain/open-shifts';
import * as staff from '../lib/domain/staff';
import { askLeave, decideLeave } from '../lib/domain/time-off';

const MID = 'REQ1';
const next = staff.weekOf(localDate(), 1).from; // a Monday
const week = (monday: object) => [monday, ...Array.from({ length: 6 }, () => ({ on: true, from: '', to: '' }))];

describe('availability, time off requests and open shifts', () => {
  beforeEach(() => vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: ['ANA', 'BEN'].map((id) => ({ id, name: id, role: 'Employee', wageCents: null })) }));

  it('flags a shift outside the stated days and hours, and refuses nonsense', async () => {
    expect(await saveAvailability(MID, 'ANA', week({ on: true, from: '18:00', to: '09:00' }))).toMatchObject({ ok: false });
    expect(await saveAvailability(MID, 'ANA', week({ on: true, from: '09:00', to: '17:00' }))).toEqual({ ok: true });
    const days = (await listAvailability(MID)).get('ANA');
    expect(outside(days, { date: next, start: '09:00', end: '17:00' })).toBe(false);
    expect(outside(days, { date: next, start: '08:00', end: '12:00' })).toBe(true);
    expect(outside(days, { date: next, start: '16:00', end: '01:00' })).toBe(true);
    expect(outside(undefined, { date: next, start: '00:00', end: '08:00' })).toBe(false);
    expect((await listAvailability('OTHER')).size).toBe(0);
  });

  it('turns an approved request into time off, once', async () => {
    const asked = await askLeave(MID, 'BEN', { from: next });
    if (!asked.ok) throw new Error(asked.error);
    expect(await askLeave(MID, 'BEN', { from: next })).toMatchObject({ ok: false });
    expect(await listLeave(MID)).toEqual([]);
    expect(await decideLeave('OTHER', asked.request.id, true)).toMatchObject({ ok: false });
    expect(await decideLeave(MID, asked.request.id, true)).toMatchObject({ ok: true });
    expect((await listLeave(MID)).length).toBe(1);
    expect(await decideLeave(MID, asked.request.id, false)).toMatchObject({ ok: false });
  });

  it('gives an open shift to one person, after approval only', async () => {
    const offered = await publishShift(MID, { date: next, start: '09:00', end: '17:00' });
    if (!offered.ok) throw new Error(offered.error);
    expect(await decideShift(MID, offered.shift.id, true)).toMatchObject({ ok: false });
    expect(await claimShift(MID, 'ANA', offered.shift.id, true)).toMatchObject({ ok: true });
    expect(await claimShift(MID, 'BEN', offered.shift.id, true)).toMatchObject({ ok: false });
    expect((await staff.listPlanned(MID, next, next)).length).toBe(0);
    expect(await decideShift(MID, offered.shift.id, true)).toMatchObject({ ok: true });
    expect((await staff.listPlanned(MID, next, next)).map((p) => p.employeeId)).toEqual(['ANA']);
  });
});
