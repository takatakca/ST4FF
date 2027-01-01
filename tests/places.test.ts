import { describe, expect, it, vi } from 'vitest';
import { getStore } from '../lib/core/store';
import { addLocation, removeLocation } from '../lib/domain/locations';
import { assignPerson, assignShift, placeOf, places } from '../lib/domain/places';
import * as staff from '../lib/domain/staff';
import { applyTemplate, TEMPLATES } from '../lib/domain/templates';

describe('people and shifts by location', () => {
  it('uses the shift’s location, else the person’s, and forgets a removed location', async () => {
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'ANA', name: 'Ana', role: 'Employee', wageCents: null }, { id: 'BEN', name: 'Ben', role: 'Employee', wageCents: null }] });
    const a = await addLocation('PL1', 'Nord'); const b = await addLocation('PL1', 'Sud');
    if (!a.ok || !b.ok) throw new Error('location');
    await getStore().put(staff.PLANNED, 'sh', 'PL1', { id: 'sh', employeeId: 'ANA', date: '2026-12-15', start: '09:00', end: '17:00' });
    expect(await assignPerson('PL1', 'ZED', a.location.id)).toMatchObject({ ok: false });
    expect(await assignPerson('PL1', 'ANA', 'nope')).toMatchObject({ ok: false });
    await Promise.all([assignPerson('PL1', 'ANA', a.location.id), assignPerson('PL1', 'BEN', b.location.id)]);
    let p = await places('PL1');
    expect(Object.keys(p.home).sort()).toEqual(['ANA', 'BEN']);
    expect(placeOf(p, { employeeId: 'ANA' })).toBe(a.location.id);
    expect(await assignShift('OTHER', 'sh', b.location.id)).toMatchObject({ ok: false });
    await assignShift('PL1', 'sh', b.location.id);
    expect(placeOf(p, (await getStore().get<staff.Planned>(staff.PLANNED, 'sh'))!.data)).toBe(b.location.id);
    await removeLocation('PL1', b.location.id);
    p = await places('PL1');
    expect([p.home.BEN, placeOf(p, { employeeId: 'ANA', locationId: b.location.id })]).toEqual([undefined, a.location.id]);
  });
});

describe('a week template for one location', () => {
  it('brings back only the shifts of the people who belong there', async () => {
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'ANA', name: 'Ana', role: 'Employee', wageCents: null }, { id: 'BEN', name: 'Ben', role: 'Employee', wageCents: null }] });
    const a = await addLocation('PL2', 'Nord');
    if (!a.ok) throw new Error('location');
    await assignPerson('PL2', 'ANA', a.location.id);
    await getStore().put(TEMPLATES, 't', 'PL2', { id: 't', name: 'x', shifts: [{ employeeId: 'ANA', day: 0, start: '09:00', end: '17:00' }, { employeeId: 'BEN', day: 1, start: '09:00', end: '17:00' }] });
    expect(await applyTemplate('PL2', 't', '2027-01-04', '', a.location.id)).toMatchObject({ ok: true, added: 1 });
  });
});
