import { describe, expect, it, vi } from 'vitest';
import { getStore } from '../lib/core/store';
import { askApproval, decideApproval, listApprovals } from '../lib/domain/early-approval';
import { saveClockRules } from '../lib/domain/clock-rules';
import { moveShift } from '../lib/domain/move-shift';
import * as staff from '../lib/domain/staff';
import { clock } from '../lib/domain/timeclock';

const plan = (mid: string, id: string, employeeId: string, date: string, start = '09:00', end = '17:00') => getStore().put(staff.PLANNED, id, mid, { id, employeeId, date, start, end, note: 'n' }, `${date}T12:00:00.000Z`);

describe('week board and early approval', () => {
  it('moves a shift with its note, never on top of another', async () => {
    vi.spyOn(staff, 'employees').mockResolvedValue({ ok: true, list: ['ANA', 'BEN'].map((id) => ({ id, name: id, role: 'Employee', wageCents: null })) });
    await plan('BOARD', 'a', 'ANA', '2026-12-15'); await plan('BOARD', 'b', 'BEN', '2026-12-16', '12:00', '20:00');
    expect(await moveShift('OTHER', { shiftId: 'a', date: '2026-12-16' })).toMatchObject({ ok: false });
    expect(await moveShift('BOARD', { shiftId: 'a', date: '2026-12-16', employeeId: 'BEN' })).toMatchObject({ ok: false });
    expect(await moveShift('BOARD', { shiftId: 'a', date: '2027-06-01' })).toMatchObject({ ok: false });
    expect(await moveShift('BOARD', { shiftId: 'a', date: '2026-12-17', employeeId: 'BEN' })).toMatchObject({ ok: true, name: 'BEN' });
    expect((await getStore().get<staff.Planned>(staff.PLANNED, 'a'))!.data).toMatchObject({ date: '2026-12-17', employeeId: 'BEN', note: 'n' });
  });
  it('lets an early arrival through only after a manager allows it', async () => {
    const nine = Date.parse('2026-12-15T14:00:00Z');
    await plan('EARLY', 'e', 'ANA', '2026-12-15');
    await saveClockRules('EARLY', { early: 'block', tolerance: '5' });
    expect(await clock('EARLY', 'ANA', 'in', nine - 3_600_000)).toMatchObject({ ok: false });
    await askApproval('EARLY', 'ANA', { date: '2026-12-15', start: '09:00' });
    const [a] = await listApprovals('EARLY', '2026-12-15');
    expect(await decideApproval('OTHER', a.id, true)).toBe(false);
    vi.useFakeTimers(); vi.setSystemTime(nine - 3_600_000);
    expect(await decideApproval('EARLY', a.id, true)).toBe(true);
    vi.useRealTimers();
    expect(await clock('EARLY', 'ANA', 'in', nine - 3_600_000)).toMatchObject({ ok: true });
  });
});
