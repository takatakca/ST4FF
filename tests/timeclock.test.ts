import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as staff from '../lib/domain/staff';
import { breakMinutes, clock, correct, gap, listPunches, presentMinutes } from '../lib/domain/timeclock';

const MID = 'CLOCK1';
const noon = Date.parse('2026-12-15T17:00:00Z'); // 12:00 in Toronto
const min = (n: number) => n * 60_000;

describe('time clock', () => {
  beforeEach(() => vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: [{ id: 'ANA', name: 'Ana', role: 'Employee', wageCents: null }] }));

  it('goes in, on break, back and out, one punch at a time', async () => {
    expect(await clock(MID, 'ANA', 'out', noon)).toMatchObject({ ok: false });
    const [a, b] = await Promise.all([clock(MID, 'ANA', 'in', noon), clock(MID, 'ANA', 'in', noon)]);
    expect([a.ok, b.ok].filter(Boolean).length).toBe(1);
    expect(await clock(MID, 'ANA', 'in', noon + min(1))).toMatchObject({ ok: false });
    await clock(MID, 'ANA', 'break', noon + min(60));
    const out = await clock(MID, 'ANA', 'out', noon + min(90));
    if (!out.ok) throw new Error(out.error);
    expect([presentMinutes(out.punch), breakMinutes(out.punch)]).toEqual([90, 30]);
    expect(gap(out.punch, [{ id: 's', employeeId: 'ANA', date: '2026-12-15', start: '11:45', end: '13:30' }])).toMatchObject({ start: 15, end: 0 });
    expect(await listPunches('OTHER')).toEqual([]);
  });

  it('keeps what was there when a manager corrects, and refuses impossible hours', async () => {
    const [p] = await listPunches(MID);
    const now = noon + min(600);
    expect(await correct(MID, 'Boss', { punch: p.id, in: '11:00', out: '10:00' }, now)).toMatchObject({ ok: false });
    const fixed = await correct(MID, 'Boss', { punch: p.id, in: '11:30', out: '13:30' }, now);
    if (!fixed.ok) throw new Error(fixed.error);
    expect(fixed.punch.history).toMatchObject([{ by: 'Boss', before: { in: noon } }]);
    expect(await correct(MID, 'Boss', { employeeId: 'ANA', date: '2026-12-15', in: '12:00', out: '14:00' }, now)).toMatchObject({ ok: false });
    expect(await correct('OTHER', 'Boss', { punch: p.id, in: '11:00' }, now)).toMatchObject({ ok: false });
    const night = await correct(MID, 'Boss', { employeeId: 'ANA', date: '2026-12-14', in: '22:00', out: '02:00' }, now);
    if (!night.ok) throw new Error(night.error);
    expect(presentMinutes(night.punch)).toBe(240);
  });
});
