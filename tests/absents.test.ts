import { describe, expect, it, vi } from 'vitest';
import { addPosition, assignPosition, positions, removePosition } from '../lib/domain/positions';
import { publishWeek, published, setManualPublish } from '../lib/domain/publish';
import * as staff from '../lib/domain/staff';
import { nearThreshold, saveLabourTarget } from '../lib/domain/targets';
import { teamWeek } from '../lib/domain/team-week';
import { localDate } from '../lib/core/time';
import { connect, fakeClover } from './helpers';

const roster = () => vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'EMPLOYEE0001', name: 'Ana', role: 'Employee', wageCents: null }] });

describe('publication, positions and targets', () => {
  it('hides drafts from the team until the week is published, and only then', async () => {
    fakeClover([(url) => (url.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana', role: 'EMPLOYEE' }] } : url.pathname.includes('/employees/') ? { id: 'EMPLOYEE0001', name: 'Ana', role: 'EMPLOYEE' } : undefined)]);
    await connect('PUBMERCHANT1');
    const today = localDate();
    const shift = { employeeId: 'EMPLOYEE0001', date: today, start: '09:00', end: '17:00' };
    const first = await staff.planShift('PUBMERCHANT1', shift);
    expect(first.ok && first.planned.draft).toBeFalsy();
    await setManualPublish('PUBMERCHANT1', true);
    const second = await staff.planShift('PUBMERCHANT1', { ...shift, start: '18:00', end: '20:00' });
    expect(second.ok && second.planned.draft).toBe(true);
    const seen = async () => { const r = await teamWeek('PUBMERCHANT1'); return r.ok ? r.days.flatMap((d) => d.shifts).length : -1; };
    expect(await seen()).toBe(1);
    expect(await publishWeek('PUBMERCHANT1', today)).toEqual({ ok: true, count: 1 });
    expect(await seen()).toBe(2);
    await staff.planShift('PUBMERCHANT1', { ...shift, start: '21:00', end: '22:00' });
    await setManualPublish('PUBMERCHANT1', false);
    expect(published(await staff.listPlanned('PUBMERCHANT1', today, today)).length).toBe(3);
  });

  it('keeps one position per person and forgets a removed one', async () => {
    roster();
    expect(await addPosition('POS', 'Cuisine')).toEqual({ ok: true });
    expect(await addPosition('POS', 'cuisine')).toMatchObject({ ok: false });
    const [p] = (await positions('POS')).list;
    await assignPosition('POS', 'EMPLOYEE0001', p.id);
    expect((await positions('POS')).of).toEqual({ EMPLOYEE0001: p.id });
    await removePosition('POS', p.id);
    expect((await positions('POS')).of).toEqual({});
  });

  it('warns before the threshold is passed, and checks the target', () => {
    const now = Date.parse('2026-12-16T12:00:00Z');
    const punch = { id: 'p', employeeId: 'EMPLOYEE0001', date: '2026-12-15', in: now - 40 * 3600_000, out: now - 10 * 3600_000, breaks: [], history: [] };
    const shift = { id: 's', employeeId: 'EMPLOYEE0001', date: '2026-12-18', start: '09:00', end: '17:00' };
    expect(nearThreshold({ from: '2026-12-14', to: '2026-12-20' }, [shift], [punch], 40, now)).toEqual([{ employeeId: 'EMPLOYEE0001', done: 30, coming: 8 }]);
    expect(nearThreshold({ from: '2026-12-14', to: '2026-12-20' }, [], [punch], 40, now)).toEqual([]);
    return saveLabourTarget('T', '120').then((r) => expect(r.ok).toBe(false));
  });
});

describe('a draft is not a commitment', () => {
  it('is left out of the Clover week report, so it makes nobody late', async () => {
    fakeClover([(url) => (url.pathname.endsWith('/employees') ? { elements: [{ id: 'EMPLOYEE0001', name: 'Ana', role: 'EMPLOYEE' }] } : url.pathname.includes('/employees/EMPLOYEE0001') && !url.pathname.endsWith('/shifts') ? { id: 'EMPLOYEE0001', name: 'Ana', role: 'EMPLOYEE' } : undefined)]);
    await connect('PUBMERCHANT2');
    await setManualPublish('PUBMERCHANT2', true);
    const today = localDate();
    await staff.planShift('PUBMERCHANT2', { employeeId: 'EMPLOYEE0001', date: today, start: '00:01', end: '00:30' });
    const week = staff.weekOf(today);
    const before = await staff.weekReport('PUBMERCHANT2', week.from, week.to);
    await publishWeek('PUBMERCHANT2', today);
    const after = await staff.weekReport('PUBMERCHANT2', week.from, week.to);
    expect(before.ok && before.rows.length).toBe(0);
    expect(after.ok && after.rows.length).toBe(1);
  });
});
